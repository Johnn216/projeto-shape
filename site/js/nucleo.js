// Núcleo: utilitários, cache local por linha, fila de sincronização e login (Supabase). Sem dependência de tela.
(function (g) {
  'use strict';
  const S = g.SEMENTE;
  // tabela → colunas da PK, na ordem mãe → filha (a fila grava nessa ordem e apaga na ordem inversa)
  const TAB = {
    tb_perfil: ['usuario_id'], tb_lugar: ['lugar_id'], tb_preferencia_treino: ['usuario_id'], tb_preferencia_programa: ['usuario_id'], tb_preferencia_tela: ['usuario_id'], tb_fase: ['fase_id'], tb_meta: ['meta_id'], tb_importacao: ['importacao_id'], tb_medicao: ['medicao_id'], tb_agua: ['agua_id'],
    tb_exercicio: ['exercicio_id'], tb_exercicio_musculo: ['exercicio_id', 'grupo_muscular_id'], tb_exercicio_substituto: ['exercicio_id', 'substituto_exercicio_id'],
    tb_plano_guardado: ['plano_guardado_id'], tb_plano: ['plano_id'], tb_plano_orientacao: ['plano_orientacao_id'], tb_treino: ['treino_id'], tb_plano_dia: ['plano_id', 'dia_semana'], tb_treino_exercicio: ['treino_exercicio_id'],
    tb_treino_serie: ['treino_serie_id'], tb_ciclo: ['ciclo_id'], tb_sessao: ['sessao_id'], tb_sessao_exercicio: ['sessao_exercicio_id'], tb_serie: ['serie_id'], tb_batimento_sessao: ['sessao_id'],
    tb_refeicao: ['refeicao_id'], tb_cardapio_item: ['cardapio_item_id'], tb_preferencia_dieta: ['usuario_id'], tb_cardio: ['cardio_id'], tb_pausa: ['pausa_id'], tb_checkin_semanal: ['checkin_semanal_id'], tb_checkin_resposta: ['checkin_semanal_id', 'dimensao_bem_estar_id'],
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
  // Vínculo sem o qual a linha não entra: se a mãe foi apagada em outro aparelho, ela volta junto. Rotina de sessão (treino_id) fica de fora: quem religa é o plano.js.
  const FIRME = {tb_sessao_exercicio: [['sessao_id', 'tb_sessao'], ['exercicio_id', 'tb_exercicio']], tb_serie: [['sessao_exercicio_id', 'tb_sessao_exercicio']], tb_batimento_sessao: [['sessao_id', 'tb_sessao']],
    tb_checkin_resposta: [['checkin_semanal_id', 'tb_checkin_semanal']], tb_registro_dor: [['regiao_corporal_id', 'tb_regiao_monitorada']], tb_exercicio_musculo: [['exercicio_id', 'tb_exercicio']],
    tb_exercicio_substituto: [['exercicio_id', 'tb_exercicio'], ['substituto_exercicio_id', 'tb_exercicio']], tb_treino_exercicio: [['exercicio_id', 'tb_exercicio']], tb_treino: [['plano_id', 'tb_plano']], tb_plano_orientacao: [['plano_id', 'tb_plano']]};
  // Vínculo que pode faltar: a linha segue sem ele.
  const FRACO = {tb_sessao: ['importacao_id', 'tb_importacao'], tb_medicao: ['importacao_id', 'tb_importacao'], tb_exercicio: ['importacao_id', 'tb_importacao'], tb_sessao_exercicio: ['treino_exercicio_id', 'tb_treino_exercicio'], tb_plano: ['plano_guardado_id', 'tb_plano_guardado']};
  // Textos que a pessoa escreve nas linhas de UNICA, com o tamanho que o banco aceita.
  const NOTAS = {tb_exercicio: {anotacao: 300, dica_execucao: 600}, tb_checkin_semanal: {observacao: 600}};
  // Tabelas em que criar a linha já é uma escolha da pessoa, com a mesma chave nos dois aparelhos. Nas outras (catálogo, importação) os valores de nascença vêm do app: se o banco tem outro, alguém corrigiu.
  const ESCOLHA = new Set(['tb_perfil', 'tb_preferencia_treino', 'tb_preferencia_programa', 'tb_preferencia_tela', 'tb_preferencia_dieta', 'tb_plano_dia', 'tb_aviso', 'tb_regiao_monitorada', 'tb_checkin_resposta']);
  // Além da chave, da mãe e da ordem, o que o banco exige para aceitar a linha: a troca de ordem leva só isto e não encosta no resto.
  const OBRIGA = {tb_treino: ['nome'], tb_treino_exercicio: ['exercicio_id', 'series_alvo', 'repeticoes_min', 'repeticoes_max', 'descanso_segundos'], tb_treino_serie: ['tipo_serie_id'], tb_sessao_exercicio: ['exercicio_id'], tb_serie: ['tipo_serie_id']};
  // Só uma linha aberta por conta (sem data de fim).
  const ABERTA = {tb_plano: ['vigente_desde', 'vigente_ate'], tb_fase: ['data_inicio', 'data_fim'], tb_ciclo: ['data_inicio', 'data_fim']};
  // Coluna que diz quando a linha mudou pela última vez: decide quando os dois aparelhos mexeram no mesmo campo.
  const QUANDO = {tb_medicao: 'registrada_em', tb_perfil: 'atualizado_em', tb_preferencia_treino: 'atualizado_em', tb_preferencia_programa: 'atualizado_em', tb_preferencia_tela: 'atualizado_em', tb_preferencia_dieta: 'atualizado_em', tb_plano_guardado: 'atualizado_em', tb_lugar: 'atualizado_em'};
  // Campos que o banco só aceita combinando entre si: [campos, quando não combinam, campo que decide de que lado vêm todos]. Sem o último, vêm do lado daqui.
  const depois = (a, b) => a != null && b != null && (typeof a === 'number' ? a > b : Date.parse(a) > Date.parse(b)), algum = (r, cs) => cs.some(c => r[c] != null);
  const COMBINA = {
    tb_sessao: [[['concluida_em', 'pausada_em', 'pausa_segundos'], r => r.concluida_em != null && r.pausada_em != null, 'concluida_em'], [['iniciada_em', 'concluida_em'], r => depois(r.iniciada_em, r.concluida_em), 'concluida_em']],
    tb_serie: [[['concluida_em', 'repeticoes', 'tempo_segundos', 'distancia_m'], r => r.concluida_em != null && !algum(r, ['repeticoes', 'tempo_segundos', 'distancia_m'])]],
    tb_treino_exercicio: [[['repeticoes_min', 'repeticoes_max'], r => depois(r.repeticoes_min, r.repeticoes_max)]], tb_treino_serie: [[['repeticoes_min', 'repeticoes_max'], r => depois(r.repeticoes_min, r.repeticoes_max)]],
    tb_plano: [[['vigente_desde', 'vigente_ate'], r => depois(r.vigente_desde, r.vigente_ate)]], tb_fase: [[['data_inicio', 'data_fim'], r => depois(r.data_inicio, r.data_fim)], [['ritmo_min_pct_semana', 'ritmo_max_pct_semana'], r => depois(r.ritmo_min_pct_semana, r.ritmo_max_pct_semana)]],
    tb_ciclo: [[['data_inicio', 'data_fim'], r => depois(r.data_inicio, r.data_fim)]], tb_pausa: [[['data_inicio', 'data_volta'], r => !depois(r.data_volta, r.data_inicio)]], tb_refeicao: [[['alimento_id', 'medida_id', 'quantidade', 'gramas'], r => { const v = ['alimento_id', 'medida_id', 'quantidade', 'gramas'].filter(c => r[c] != null).length; return v > 0 && v < 4; }]]
  };
  // Casas decimais que o banco guarda: o app já grava arredondado, para a tela, a fila e o banco terem o mesmo número.
  const CASAS = {tb_perfil: {altura_cm: 1}, tb_fase: {peso_inicial_kg: 2, peso_meta_kg: 2, ritmo_min_pct_semana: 2, ritmo_max_pct_semana: 2}, tb_meta: {valor: 2}, tb_medicao: {valor: 2}, tb_exercicio_musculo: {fator_volume: 1}, tb_preferencia_treino: {barra_kg: 2, smith_kg: 2, maquina_anilha_kg: 2}, tb_lugar: {barra_kg: 2, smith_kg: 2, maquina_anilha_kg: 2, barra_max_kg: 2},
    tb_serie: {carga_kg: 2, distancia_m: 1}, tb_treino_serie: {carga_kg: 2, distancia_m: 1}, tb_cardapio_item: {quantidade: 2}, tb_refeicao: {quantidade: 2, gramas: 1, kcal: 1, proteina_g: 1, carboidrato_g: 1, gordura_g: 1}};
  const ORDEM = Object.keys(TAB), DOM = Object.keys(S.DOMINIOS), SEP = '\u0001';
  // Apaga da filha para a mãe. A importação vai antes do exercício: os treinos dela saem junto e soltam os exercícios que ela criou.
  const APAGA = ORDEM.filter(t => t !== 'tb_importacao').reverse(); APAGA.splice(APAGA.indexOf('tb_exercicio'), 0, 'tb_importacao');
  const pkDom = t => Object.keys(S.DOMINIOS[t][0])[0];
  const pkDe = t => TAB[t] || [pkDom(t)];
  const chave = (t, r) => pkDe(t).map(c => r[c]).join('|');
  // Colunas da filha f que apontam para a mãe t; SOBE é o caminho de volta: filha → [[coluna, mãe], ...].
  const colunasMae = (t, f) => [pkDe(t)[0]].concat(f === 'tb_exercicio_substituto' ? ['substituto_exercicio_id'] : []);
  const SOBE = {}; Object.keys(LEVA).forEach(m => LEVA[m].forEach(f => colunasMae(m, f).forEach(c => { (SOBE[f] = SOBE[f] || []).push([c, m]); })));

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
  // vez: conta as trocas de conta. Quem esperou a rede confere por ela, e não pela conta: a mesma pessoa pode ter saído e voltado, com outra no meio, e o que foi lido na espera pode ser da outra.
  let vez = 0, C = {}, P = {}, V = {}, memo = {}, sb = null, sess = null, uid = null, modo = 'local', cfgN = null;
  let estado = {sinc: 'local', baixou: false, limpa: false,      // limpa: a última descida começou e terminou com a fila vazia, então o que está aqui é o que está no banco
    erro: null, rejeitados: 0};
  const ouvintes = [];
  const emite = (tipo, extra) => ouvintes.forEach(f => { try { f(tipo, extra); } catch (e) { console.error(e); } });
  const ls = {
    get: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  const kC = () => 'ps2:c:' + uid, kZ = () => 'ps2:z:' + uid, kP = () => 'ps2:p:' + uid, kV = () => 'ps2:v:' + uid;
  const toca = t => { V[t] = (V[t] || 0) + 1; delete memo[t]; };
  const partes = kp => { const i = kp.indexOf(SEP); return [kp.slice(0, i), kp.slice(i + 1)]; };

  // ---------- guardado do aparelho ----------
  // Fila (P), um item por linha: t: hora da mudança; r: a linha, até o cache ser gravado; e o que se sabe do banco:
  //   b: a linha está no banco, e este é o valor que cada coluna mudada aqui tinha lá.
  //   i: a linha nasceu aqui, e este é o valor de nascença de cada coluna mudada depois. Sem "b" nem "i", veio da fila de uma versão anterior do app.
  //   s: um envio saiu e a resposta não chegou: pode ter entrado ou não. Guarda o valor que foi, nas colunas mudadas depois dele; nas outras foi o valor de agora.
  //   z: o valor de envios anteriores a "s", também sem resposta: um pedido preso pode chegar ao banco bem depois de o app ter lido e mandado de novo.
  //   ja: o banco disse que a linha já existe: ler antes de mandar de novo.
  //   del: chave da linha apagada; so: campo que precisa estar vazio no banco para apagar; a: resumo do que foi apagado; foi: a exclusão saiu e a resposta não chegou.
  //   leva: numa exclusão, as filhas diretas que o banco leva junto. Podem nascer de novo com a mesma chave debaixo de outra mãe (importar o mesmo arquivo de novo).
  //   tira: {del, so, a, foi, leva} de uma linha apagada e criada de novo com a mesma chave: primeiro apaga, depois cria.
  // Marca (sinc): até onde as mudanças do banco já estão nas linhas daqui. {e: época do banco, n: número da transação, em: quando a conta inteira foi baixada}. Sem ela, baixa tudo.
  // Vale a regra: toda linha fora da fila está pelo menos tão nova quanto a marca. Por isso ela é gravada junto com as linhas, no mesmo texto, e nunca à parte: quem lê ou cobre um, lê ou cobre os dois.
  // duvidou: algo aqui pode não bater com o banco sem o banco ter mudado (exclusão recusada, linha que falta): só a conta inteira resolve.
  let sinc = null, duvidou = false; const maisVelha = (a, b) => a && b && a.e === b.e ? {e: a.e, n: Math.min(a.n, b.n), em: Math.min(a.em, b.em)} : null;
  let tC = null, sujaC = new Set(), sujaP = new Map(), aviso = false, visto = null, nV = 0;
  // Linhas que uma exclusão ainda na fila vai tirar do banco: as apagadas e criadas de novo, e as filhas diretas do que foi apagado. O que estiver vivo aqui e for uma delas, ou estiver debaixo de uma, só pode ir depois da exclusão.
  let ameaca = null;
  const ameacas = f => { const o = new Set(); Object.keys(f).forEach(kp => { const x = f[kp], ex = x.tira || x; if (x.tira) o.add(kp); if (ex.leva) ex.leva.forEach(k => o.add(k)); }); return o; }, ameacadas = () => ameaca || (ameaca = ameacas(P));
  const caidas = new Set();      // o que esta aba tinha e outra aba tirou do guardado
  const faltaC = new Set();      // o que a fila guardada diz e o cache guardado ainda não: precisa ir para o cache antes de sair da fila
  const levadas = new Set();      // linhas com exclusão atendida pelo banco desde o começo da descida em curso
  const mexidas = new Set(), ABA = Math.random().toString(36).slice(2);      // mexidas: o que mudou ou subiu desde o começo da descida em curso
  const poeLinha = (t, k, r) => { if (r) C[t][k] = r; else delete C[t][k]; const kp = t + SEP + k; if (P[kp] && P[kp].r && r) P[kp].r = r; sujaC.add(kp); mexidas.add(kp); toca(t); };
  // sujaP: o que mudou na fila e ainda não foi gravado, com a hora mais nova que esta aba conhece da linha
  const hora = p => (p && p.t) || 0, sujaFila = (kp, p) => sujaP.set(kp, Math.max(sujaP.get(kp) || 0, hora(P[kp]), hora(p)));
  const ameacador = p => !!p && !!(p.tira || p.leva), poeFila = (kp, p) => {
    if (ameacador(p) || ameacador(P[kp])) ameaca = null; sujaFila(kp, p);
    if (p && p.r) { const [t, k] = partes(kp); if (C[t] && C[t][k]) p.r = C[t][k]; }      // a linha que a fila leva é sempre a de agora
    if (p) P[kp] = p; else delete P[kp]; mexidas.add(kp);
  };
  // Cada aba enxerga o que a outra gravou com um pequeno atraso, e nesse meio uma pode gravar a fila por cima da outra. Por isso o carimbo (ps2:v) diz, junto com a fila:
  //   w: até que gravação de cada aba quem gravou por último já tinha visto; p: resumo da fila a que isto se refere (as duas chaves podem ficar com autores diferentes).
  // meus: o que esta aba gravou na fila, com o número da gravação e as últimas versões da linha (v). Se quem gravou por último não a tinha visto, a mudança foi coberta e volta; se tinha, o que falta saiu de propósito (subiu).
  const meus = new Map(), ABAS = 50; let W = {}, resumoP = '', gravando = false;
  const resumoDe = x => { let h = 5381; for (let i = 0; i < x.length; i++) h = (h * 33 ^ x.charCodeAt(i)) | 0; return x.length + ':' + h; };
  const leFila = () => { let x = null; try { x = localStorage.getItem(kP()); } catch (e) { /* segue */ } resumoP = resumoDe(x || ''); try { return JSON.parse(x || 'null') || {}; } catch (e) { return {}; } };
  const poeP = () => { const x = JSON.stringify(P); try { localStorage.setItem(kP(), x); } catch (e) { return false; } resumoP = resumoDe(x); return true; };
  const leV = () => { const v = ls.get(kV()); return v && v.id ? v : {id: v, w: null}; };
  const carimba = () => { delete W[ABA]; W[ABA] = ++nV; Object.keys(W).slice(0, -ABAS).forEach(a => { delete W[a]; }); visto = ABA + nV; ls.set(kV(), {id: visto, w: W, p: resumoP}); };
  function cobertas(v, fila) {
    const w = v.w && v.p === resumoP ? v.w : null; let n = 0; W = Object.assign({}, w);
    meus.forEach((m, kp) => { const f = fila[kp], p = P[kp];
      if ((w && w[ABA] >= m.n) || hora(f) > m.t) { if (hora(f) !== m.t) meus.delete(kp); return; }
      if (!f && !p) return;      // já subiu; fica lembrada (até 1 min) para o caso de a outra aba ainda trazer de volta uma versão mais velha
      const certo = !!w && ABA in w; if (!certo && f && p && hora(f) === m.t) return;
      sujaP.set(kp, Math.max(sujaP.get(kp) || 0, m.t)); sujaC.add(kp); n++; if (!p) return;
      if (p.del) { if (!certo) P[kp] = Object.assign({}, p, {foi: 1}); return; }
      // a outra aba pode já ter enviado a versão que tinha visto desta linha; sem saber qual viu, vale a anterior. Fica como envio sem resposta, com o que foi
      const [t, k] = partes(kp), l = C[t][k], foi = (f && f.r) || (m.v.filter(x => (certo ? x[0] <= w[ABA] : x[0] < m.n)).pop() || [])[1], n0 = Object.assign({}, p, {r: l}), s = {};
      if (foi && l) Object.keys(l).forEach(c => { if (!igual(l[c], foi[c])) s[c] = foi[c] === undefined ? null : foi[c]; });
      if (!certo || foi) n0.s = Object.assign({}, p.s, s); P[kp] = n0; });
    return n;
  }
  // Item da fila que não leva a linha (fila longa): ela só está no cache, que outra aba pode ter gravado por cima sem ter visto esta. O que falta lá sai do que esta aba tem.
  // Linha ausente volta inteira. Linha de antes da mudança recebe só as colunas mudadas, e só se esta aba conhece a mesma versão. Devolve null se o cache está certo.
  function repoe(kp, f, guardada) {
    const [t, k] = partes(kp), p = P[kp], l = C[t] && C[t][k]; if (!l || (p && p.del)) return null; if (!guardada) return l; if (hora(f) !== hora(p)) return null;
    const era = f.b || f.i || {}; let n = null; Object.keys(era).forEach(c => { if (!igual(l[c], guardada[c]) && igual(guardada[c], era[c])) (n = n || Object.assign({}, guardada))[c] = l[c]; }); return n;
  }
  // A fila é gravada na hora e o cache um pouco depois: ele ainda pode trazer o que estava debaixo de uma linha apagada, e o vínculo com ela.
  // O que foi criado ou ligado de novo está sempre na fila; o que não está saiu junto com a mãe.
  function tiraMortas(T, fila) {
    const mortas = ameacas(fila), idas = new Set(Object.keys(fila).filter(kp => fila[kp].del)); idas.forEach(kp => mortas.add(kp)); if (!mortas.size && !sujaC.size) return;
    ORDEM.forEach(t => { if (SOBE[t]) Object.keys(T[t]).forEach(k => { const x = T[t][k], kp = t + SEP + k; if (!SOBE[t].some(([c, m]) => x[c] != null && (mortas.has(m + SEP + x[c]) || (!T[m][x[c]] && !fila[kp])))) return; mortas.add(kp);
      if (fila[kp] && SOBE[t].some(([c, m]) => x[c] != null && idas.has(m + SEP + x[c]))) { sujaP.set(kp, Math.max(sujaP.get(kp) || 0, hora(fila[kp]))); delete fila[kp]; idas.add(kp); delete T[t][k]; faltaC.add(kp); }      // a mãe foi apagada numa aba enquanto a outra ainda mexia na filha
      else if (!fila[kp]) { delete T[t][k]; faltaC.add(kp); } }); });
    Object.keys(SOLTA).forEach(m => { const f = SOLTA[m], c = pkDe(m)[0]; if (!Array.from(mortas).some(kp => kp.startsWith(m + SEP))) return;
      Object.keys(T[f]).forEach(k => { const x = T[f][k], kp = f + SEP + k, p = fila[kp]; if (x[c] == null || !mortas.has(m + SEP + x[c]) || (T[m][x[c]] && p && (!p.b || c in p.b))) return; T[f][k] = Object.assign({}, x, {[c]: null}); if (p && p.r) p.r = T[f][k]; faltaC.add(kp); }); });
  }
  // Mexeu aqui no que estava debaixo de uma linha que a outra aba já tirou, sem esta saber: vai junto, como em tiraMortas(). O banco nunca aceitaria, e ficaria preso na fila.
  // Filha sem mãe por outro motivo continua na fila e aparece em recusados(): é a pessoa quem decide.
  function tiraCaidas(T, fila) {
    let n = 0; if (caidas.size) ORDEM.forEach(t => { if (SOBE[t]) Object.keys(fila).forEach(kp => { if (!kp.startsWith(t + SEP) || fila[kp].del) return; const k = kp.slice(t.length + 1), x = T[t][k]; if (!x || !SOBE[t].some(([c, m]) => x[c] != null && !T[m][x[c]] && caidas.has(m + SEP + x[c]))) return;
      sujaP.set(kp, Math.max(sujaP.get(kp) || 0, hora(fila[kp]))); delete fila[kp]; delete T[t][k]; faltaC.add(kp); caidas.add(kp); toca(t); n++; }); });
    return n > 0;
  }
  // Outra aba gravou neste mesmo guardado: vale o que está nele, mais o que esta aba mudou e ainda não gravou.
  function junta() {
    if (!uid) return false;
    const v = leV(); if (v.id === visto) { if (sujaP.size && tiraCaidas(C, P)) ameaca = null; return false; }
    visto = v.id; faltaC.clear(); const fila = leFila(), voltaram = cobertas(v, fila), o = guardadoDe(uid) || {}, novo = {};
    ORDEM.forEach(t => { novo[t] = {}; (o[t] || []).forEach(r => { novo[t][chave(t, r)] = r; }); });
    let repostas = 0;
    Object.keys(fila).forEach(kp => { const [t, k] = partes(kp), f = fila[kp]; if (!novo[t]) return; if (f.del) { if (novo[t][k]) faltaC.add(kp); delete novo[t][k]; return; }
      const l = f.r || repoe(kp, f, novo[t][k]); if (!l) return; if (!f.r) repostas++; if (JSON.stringify(l) !== JSON.stringify(novo[t][k])) faltaC.add(kp); novo[t][k] = l; });
    // mudança que a outra aba fez depois da última que esta conhece: vale a dela, inteira. Tirar da fila o que subiu não pode levar junto a correção feita durante o envio.
    const passou = kp => hora(fila[kp]) > Math.max(hora(P[kp]), sujaP.get(kp) || 0), dela = new Set(Array.from(sujaC).concat(Array.from(sujaP.keys())).filter(passou));
    dela.forEach(kp => { sujaC.delete(kp); sujaP.delete(kp); });
    sujaC.forEach(kp => { const [t, k] = partes(kp); if (C[t][k]) novo[t][k] = C[t][k]; else delete novo[t][k]; });
    sujaP.forEach((_, kp) => { if (P[kp]) fila[kp] = P[kp]; else delete fila[kp]; });
    tiraMortas(novo, fila);
    // no meio de uma descida, o que a outra aba mudou é mais novo que o retrato que está chegando
    if (descida) Object.keys(P).forEach(kp => { const ex = P[kp].tira || P[kp], la = fila[kp] && (fila[kp].tira || fila[kp]); if (P[kp].tira && !(la && la.del)) levadas.add(kp); if (ex.leva && !(la && la.leva)) ex.leva.forEach(k => levadas.add(k)); });
    if (descida) Object.keys(P).forEach(kp => { if (!fila[kp]) mexidas.add(kp); });      // subiu pela outra aba: o retrato que está chegando pode ser de antes
    if (descida) ORDEM.forEach(t => new Set(Object.keys(C[t]).concat(Object.keys(novo[t]))).forEach(k => { if (JSON.stringify(C[t][k]) !== JSON.stringify(novo[t][k])) mexidas.add(t + SEP + k); }));
    ORDEM.forEach(t => Object.keys(C[t] || {}).forEach(k => { if (!novo[t][k]) caidas.add(t + SEP + k); })); caidas.forEach(kp => { const [t, k] = partes(kp); if (novo[t][k]) caidas.delete(kp); });
    tiraCaidas(novo, fila);
    const la = (o.sinc || [])[0] || null; sinc = duvidou ? null : sujaC.size ? maisVelha(sinc, la) : la;      // as linhas passam a ser as do guardado, e a marca vai com elas
    ORDEM.forEach(t => { C[t] = novo[t]; toca(t); }); P = fila; ameaca = null; adianta();
    if (voltaram) { if (!gravando) salvaPend(); agenda(700); } if (voltaram || repostas) salvaCache();
    return true;
  }
  // Histórico que não cabe por extenso (o navegador dá uns 5 milhões de letras) é guardado por coluna, sem repetir nome de campo nem valor: ocupa cerca de um quarto.
  // Fica em outra chave (ps2:z) para uma versão anterior do app não tropeçar nela: sem ps2:c, ela só baixa de novo.
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, tiraId = v => v.replace(/-/g, ''), poeId = v => v.slice(0, 8) + '-' + v.slice(8, 12) + '-' + v.slice(12, 16) + '-' + v.slice(16, 20) + '-' + v.slice(20);
  let apertado = false;
  function aperta(rs) {
    const grupos = new Map(); rs.forEach(r => { const c = Object.keys(r).join(); if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push(r); });
    return Array.from(grupos.values()).map(g2 => ({n: g2.length, c: Object.keys(g2[0]).map(c => {
      const vs = g2.map(r => r[c]), pos = new Map(); vs.forEach(v => { if (!pos.has(v)) pos.set(v, pos.size); });
      if (pos.size === 1) return [c, 'v', vs[0]];
      const id = vs.every(v => typeof v === 'string' && UUID.test(v)), l = pos.size * 2 < vs.length ? Array.from(pos.keys()) : vs;
      return [c, id ? 'u' : 'l', id ? l.map(tiraId).join('') : l].concat(l === vs ? [] : [vs.map(v => pos.get(v))]);
    })}));
  }
  function afrouxa(gs) {
    const out = [];
    gs.forEach(({n, c}) => { const rs = Array.from({length: n}, () => ({}));
      c.forEach(([col, tipo, x, onde]) => { const l = tipo === 'u' ? x.match(/.{32}/g).map(poeId) : x; rs.forEach((r, i) => { r[col] = tipo === 'v' ? x : l[onde ? onde[i] : i]; }); });
      rs.forEach(r => out.push(r)); });
    return out;
  }
  function guardadoDe(u) { const o = ls.get('ps2:c:' + u); if (o) return o; const z = ls.get('ps2:z:' + u); if (!z) return null; const s = {}; Object.keys(z).forEach(t => { s[t] = afrouxa(z[t]); }); return s; }
  const tiraChave = k => { try { localStorage.removeItem(k); } catch (e) { /* segue */ } };
  function guardaLinhas() {
    const o = {}; ORDEM.forEach(t => { o[t] = Object.values(C[t] || {}); });
    if (sinc) o.sinc = [sinc];      // em lista, como uma tabela de uma linha: uma versão anterior do app abre o guardado sem tropeçar nela
    if (!apertado && ls.set(kC(), o)) { tiraChave(kZ()); return true; }
    Object.keys(o).forEach(t => { if (o[t].length) o[t] = aperta(o[t]); else delete o[t]; });
    const antes = ls.get(kC()); tiraChave(kC()); if (ls.set(kZ(), o)) { apertado = true; return true; }      // o guardado por extenso sai antes: os dois juntos não cabem
    if (antes) ls.set(kC(), antes); return false;
  }
  // "cheio": o aparelho recusou guardar (memória do navegador esgotada); a tela avisa para a pessoa conectar e enviar.
  const gravaFila = () => { gravando = true; try { junta(); } finally { gravando = false; } if (!poeP()) { if (apertado) return false; apertado = true; if (!guardaLinhas() || !poeP()) return false; }
    if (modo !== 'local') { const em = Date.now(); sujaP.forEach((h, kp) => { const [t, k] = partes(kp), m = meus.get(kp), v = ((m && m.v) || []).slice(-4); if (C[t][k]) v.push([nV + 1, C[t][k]]); meus.set(kp, {n: nV + 1, t: Math.max(h, hora(P[kp])), em, v}); }); meus.forEach((m, kp) => { if (!P[kp] && em - m.em > 6e4) meus.delete(kp); }); }
    sujaP.clear(); carimba(); return true; };
  function poeCache() {
    clearTimeout(tC); tC = null; junta();
    if (!guardaLinhas()) return false;
    sujaC.clear(); faltaC.clear(); const ks = Object.keys(P).filter(k => P[k].r);      // a fila leva a linha junto até subir: o cache também pode ser coberto pela outra aba. A longa (importação) não cabe duas vezes e fica só com as das últimas mudanças; as outras, repoe() confere
    if (ks.length > 300) { ks.sort((a, b) => hora(P[b]) - hora(P[a])).slice(150).forEach(k => { delete P[k].r; }); poeP(); } carimba(); return true;
  }
  const guardaCache = () => { if (!poeCache()) emite('cheio'); };
  // Grava na hora que a marca não vale mais, antes de a fila esquecer o motivo: se o app fechar em seguida, ele baixa tudo ao abrir.
  const duvida = () => { duvidou = true; if (!sinc) return; sinc = null; guardaCache(); };
  const salvaCache = () => { clearTimeout(tC); tC = setTimeout(guardaCache, 900); };
  // Uma gravação só para tudo que mudou no mesmo passo. Cada item leva a linha junto: se o app fechar antes de o cache ser gravado, nada falta.
  const salvaPend = () => { if (aviso) return; aviso = true; const dono = uid; Promise.resolve().then(() => { if (!aviso) return; aviso = false; if (uid === dono && uid && !gravaFila()) emite('cheio'); }); };
  const guardaTudo = () => { if (!uid || !(tC || aviso || sujaC.size || sujaP.size)) return; aviso = false; if (sujaP.size && !gravaFila()) emite('cheio'); guardaCache(); };

  function carregaLocal() {
    C = {}; P = leFila(); meus.clear(); ameaca = null; V = {}; memo = {}; sujaC.clear(); sujaP.clear(); mexidas.clear(); levadas.clear(); faltaC.clear(); caidas.clear(); semLinha.clear(); const v0 = leV(); visto = v0.id; W = Object.assign({}, v0.p === resumoP ? v0.w : null);
    const o = guardadoDe(uid) || {}; sinc = (o.sinc || [])[0] || null; duvidou = false; apertado = !!ls.get(kZ()) && !ls.get(kC());
    ORDEM.forEach(t => { C[t] = {}; (o[t] || []).forEach(r => { C[t][chave(t, r)] = r; }); });
    DOM.forEach(t => { C[t] = {}; S.DOMINIOS[t].forEach(r => { C[t][r[pkDom(t)]] = r; }); });
    Object.keys(P).forEach(kp => { const [t, k] = partes(kp); if (!TAB[t]) return void delete P[kp]; if (P[kp].del ? C[t][k] : P[kp].r && JSON.stringify(P[kp].r) !== JSON.stringify(C[t][k])) faltaC.add(kp); if (P[kp].del) delete C[t][k]; else if (P[kp].r) C[t][k] = P[kp].r; });
    tiraMortas(C, P); adianta();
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

  // Faz uma conta com as linhas de outra pessoa no lugar das desta conta: o profissional usa as mesmas regras do aluno (decisoes.js).
  // tabelas: {tabela: [linhas]}. f roda na hora, sem espera no meio. Nada é gravado, e tentar gravar para a conta: as linhas são de outra pessoa.
  let emprestado = false; const soLeitura = () => { if (emprestado) throw new Error('Os dados do aluno são só para leitura.'); };
  function com(tabelas, f) {
    soLeitura(); const c = C, m = memo, novo = {}; ORDEM.forEach(t => { novo[t] = {}; }); DOM.forEach(t => { novo[t] = c[t]; });
    Object.keys(tabelas || {}).forEach(t => { if (TAB[t]) (tabelas[t] || []).forEach((r, i) => { const k = chave(t, r); novo[t][/undefined/.test(k) || k in novo[t] ? '~' + i : k] = r; }); });      // o banco não manda a chave de toda linha
    C = novo; memo = {}; emprestado = true; try { return f(); } finally { C = c; memo = m; emprestado = false; }
  }

  // ---------- escrita (otimista: grava no cache e entra na fila) ----------
  let seq = 0;
  // Muitas linhas no mesmo instante adiantam a contagem: cada aba parte da maior que já viu, para a mudança feita depois ter sempre a hora maior.
  const adianta = () => { Object.keys(P).forEach(k => { if (P[k].t > seq) seq = P[k].t; }); };
  const marca = kp => (seq = Math.max(Date.now(), seq + 1, hora(P[kp]) + 1));      // sempre depois da mudança anterior da mesma linha, venha de que aba vier
  // O mesmo valor escrito de dois jeitos (77 e "77.00", Z e +00:00) não é mudança.
  const DATA = /^\d{4}-\d\d-\d\d[T ]/, HORA = /^\d\d:\d\d(:\d\d)?$/;
  const emOrdem = v => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, c) => { o[c] = x[c]; return o; }, {}) : x);
  function igual(a, b) {
    if (a === b) return true; if (a == null || b == null) return a == null && b == null;
    if (typeof a === 'object' || typeof b === 'object') return emOrdem(a) === emOrdem(b);
    if (typeof a === 'number' || typeof b === 'number') return a !== '' && b !== '' && Number(a) === Number(b);
    if (DATA.test(a) && DATA.test(b)) return Date.parse(a) === Date.parse(b);
    return HORA.test(a) && HORA.test(b) && a.slice(0, 5) === b.slice(0, 5) && (a.slice(6) || '00') === (b.slice(6) || '00');
  }
  // Põe a linha na fila sabendo o que mudou: "antes" é como ela estava (nada, se é nova).
  function enfileira(t, k, antes, muda) {
    const kp = t + SEP + k, p = P[kp], n = {t: marca(kp), r: C[t][k]}, soma = o => { o = Object.assign({}, o); if (antes) muda.forEach(c => { if (!(c in o)) o[c] = antes[c] == null ? null : antes[c]; }); return o; };
    if (p && (p.del || p.tira)) n.tira = p.tira || {del: p.del, so: p.so, a: p.a, foi: p.foi, leva: p.leva};
    if (antes && (!p || p.b)) n.b = soma(p && p.b); else if (!p || p.i || p.del) n.i = soma(p && p.i);
    if (p && p.s) n.s = soma(p.s); if (p && p.z) n.z = p.z; if (p && p.ja) n.ja = 1;
    poeFila(kp, n);
  }
  const comCasas = (t, r) => { const cs = CASAS[t]; let n = r; if (cs) Object.keys(cs).forEach(c => { const v = r[c]; if (typeof v !== 'number' || !isFinite(v)) return; const a = Number(Math.round(Math.abs(v) + 'e' + cs[c]) + 'e-' + cs[c]) * (v < 0 ? -1 : 1); if (a === v || isNaN(a)) return; if (n === r) n = Object.assign({}, r); n[c] = a; }); return n; };
  function grava(t, r) {
    soLeitura(); junta(); mexeu = Date.now(); r = comCasas(t, r);
    if (TAB[t] && !r.usuario_id) r.usuario_id = uid;
    const k = chave(t, r), antes = C[t][k], muda = Object.keys(r).filter(c => !antes || !igual(antes[c], r[c]));
    if (t === 'tb_medicao' && antes && muda.includes('valor') && !muda.includes('registrada_em')) { r = Object.assign({}, r, {registrada_em: U.agora()}); muda.push('registrada_em'); }
    poeLinha(t, k, Object.assign({}, antes, r));
    if (!antes || muda.length || P[t + SEP + k]) { enfileira(t, k, antes, muda); salvaPend(); salvaCache(); agenda(700); }
    emite('escrita', t);
    return C[t][k];
  }
  function apaga(t, r, resumo, leva) {
    soLeitura(); junta();
    const k = chave(t, r); if (!C[t][k]) return;
    const pk = {}; pkDe(t).forEach(c => { pk[c] = C[t][k][c]; });
    // série que aqui está por fazer pode já ter sido feita em outro aparelho: o banco só apaga se ela continuar por fazer
    const kp = t + SEP + k, p = P[kp] || {}, eraFeita = C[t][k].concluida_em != null || [p.b, p.i, p.s].some(o => o && o.concluida_em != null), so = p.tira ? p.tira.so : t === 'tb_serie' && !eraFeita ? 'concluida_em' : null;
    // apagada, criada de novo e apagada outra vez antes de a primeira exclusão ir: no banco continua a linha original, então vale a primeira exclusão, com o resumo dela
    if (p.tira) resumo = p.tira.a;
    if (!so && !resumo) resumo = resume(ramo(t, C[t][k]));
    leva = Array.from(new Set((leva || []).concat((p.tira && p.tira.leva) || [])));
    // debaixo de uma exclusão que ainda está na fila, ela já vai sair do banco junto: pedir à parte só faria a outra parecer mudada por outro aparelho
    const junto = !p.tira && sob(t, C[t][k]);
    poeLinha(t, k, null); solta(t, pk);
    poeFila(kp, junto ? null : Object.assign({t: marca(kp), del: pk}, so ? {so} : {a: resumo}, leva.length ? {leva} : null, p.tira && p.tira.foi ? {foi: 1} : null)); salvaPend(); salvaCache(); agenda(300); emite('escrita', t);
  }
  // A linha e tudo que o banco leva junto com ela: [[tabela, linhas], ...].
  function ramo(t, r) {
    const out = [[t, [r]]], desce = (t2, rs) => (LEVA[t2] || []).forEach(f => { const c = pkDe(t2)[0], fs = Array.from(new Set(colunasMae(t2, f).reduce((l, col) => l.concat(...rs.map(x => de(f, col, x[c]))), []))); if (fs.length) { out.push([f, fs]); desce(f, fs); } });
    desce(t, [r]); return out;
  }
  // Resumo do que foi apagado, para reconhecer depois se é a mesma coisa que está no banco. Vínculo que o banco esvazia sozinho (FRACO) não conta: ele muda quando outra exclusão da mesma fila entra.
  // Só entram as colunas que o aparelho conhece; linha que ainda estava na fila (fora) não tem como ser comparada.
  const chao = v => v == null || v === '' || v === false || v === 0 ? '' : typeof v === 'object' ? emOrdem(v) : typeof v === 'string' && DATA.test(v) ? String(Date.parse(v)) : typeof v === 'string' && HORA.test(v) ? v.slice(0, 5) : String(v);
  const digere = (cols, rs) => mistura(rs.map(r => cols.map(c => chao(r[c])).join(SEP)).sort().join('\n'));
  function resume(partesDoRamo) {
    const o = {fora: []};
    partesDoRamo.forEach(([t, rs]) => { const certas = rs.filter(r => { const kp = t + SEP + chave(t, r); if (P[kp]) o.fora.push(kp); return !P[kp]; }); if (!certas.length) return;
      const cols = Object.keys(certas[0]).filter(c => c !== QUANDO[t] && c !== (FRACO[t] || [])[0] && certas.every(r => c in r)); o[t] = [cols, digere(cols, certas)]; });
    if (!o.fora.length) delete o.fora; return o;
  }
  // A linha está debaixo de outra que foi apagada e criada de novo, e a exclusão ainda não foi ao banco: ela levaria esta junto. "corta": durante a descida, também o que já foi levado.
  // Vínculo com uma linha apagada e criada de novo: a exclusão, quando for, vai esvaziá-lo no banco. Fica na fila até lá, mesmo que o banco já tenha o valor daqui.
  const vaiSoltar = (t, l) => { const [c, m] = FRACO[t] || [], p = c && l[c] != null && P[m + SEP + l[c]]; return p && p.tira ? {[c]: null} : null; };
  const temTira = () => ameacadas().size > 0;
  const some = (kp, corta) => ameacadas().has(kp) || (!!corta && (levadas.has(kp) || corta.has(kp)));
  const sob = (t, r, corta) => some(t + SEP + chave(t, r), corta) || (SOBE[t] || []).some(([c, m]) => { if (r[c] == null) return false; const mae = C[m][r[c]]; return mae ? sob(m, mae, corta) : some(m + SEP + r[c], corta); });
  // O banco atendeu a exclusão de uma linha que aqui já foi criada de novo: ele levou também as filhas e esvaziou os vínculos, então tudo que está debaixo dela vai inteiro outra vez.
  function levou(t, id, leva) {
    (leva || []).forEach(kp => levou(...partes(kp)));
    levadas.add(t + SEP + id); const r = C[t][id], c = pkDe(t)[0]; if (!r) return;
    ramo(t, r).forEach(([f, rs]) => rs.forEach(x => { const kp = f + SEP + chave(f, x), q = P[kp]; if (q && (q.del || q.tira || (q.i && !q.s && !q.ja))) return; poeFila(kp, {t: q ? q.t : marca(kp), i: Object.assign({}, q && q.b, q && q.i), r: x}); }));
    if (SOLTA[t]) de(SOLTA[t], c, r[c]).forEach(x => { const kp = SOLTA[t] + SEP + chave(SOLTA[t], x), q = P[kp]; if (!q || (q.b && !q.tira)) poeFila(kp, Object.assign({}, q, {t: q ? q.t : marca(kp), b: Object.assign({}, q && q.b, {[c]: null}), r: x})); });
  }
  // Quem apontava para a linha apagada fica sem o vínculo, como o banco faz: sem isso, a próxima gravação dela seria recusada.
  function solta(t, pk) {
    const f = SOLTA[t], c = pkDe(t)[0]; if (!f) return;
    de(f, c, pk[c]).slice().forEach(r => { const k = chave(f, r), kp = f + SEP + k, p = P[kp]; poeLinha(f, k, Object.assign({}, r, {[c]: null}));
      if (!p || !p.b || !(c in p.b)) return; const n = Object.assign({}, p, {b: Object.assign({}, p.b)}); delete n.b[c]; if (n.s) { n.s = Object.assign({}, n.s); delete n.s[c]; } poeFila(kp, Object.keys(n.b).length ? n : null); });      // quem esvazia no banco é a exclusão
  }
  // Apaga a linha e tudo que depende dela com um pedido só: o banco leva o resto junto. Devolve quantas linhas saíram, ou false se algo em uso impede.
  function apagaArvore(t, r) { soLeitura();
    junta(); const fora = []; let presa = false;
    const alvo = C[t][chave(t, r)], resumo = alvo && resume(ramo(t, alvo));
    (function desce(t2, r2) {
      const c = pkDe(t2)[0], id = r2[c];
      if ((PRESA[t2] || []).some(f => de(f, c, id).length)) presa = true;
      (LEVA[t2] || []).forEach(f => { let fs = de(f, c, id); if (f === 'tb_exercicio_substituto') fs = fs.concat(de(f, 'substituto_exercicio_id', id)); fs.forEach(x => { fora.push([f, x]); desce(f, x); }); });
    })(t, r);
    if (presa || !C[t][chave(t, r)]) return false;
    const filhas = fora.filter(([f, x]) => (LEVA[t] || []).includes(f) && colunasMae(t, f).some(c => x[c] === r[pkDe(t)[0]])).map(([f, x]) => f + SEP + chave(f, x));
    fora.forEach(([f, x]) => { const k = chave(f, x); poeLinha(f, k, null); const kp = f + SEP + k, p = P[kp]; if (p) poeFila(kp, p.tira ? Object.assign({t: marca(kp)}, p.tira) : null); });      // a que já tinha uma exclusão à parte continua com ela
    fora.forEach(([f, x]) => solta(f, x));
    apaga(t, r, resumo, filhas);
    return fora.length + 1;
  }
  // Muitas linhas de uma vez, de várias tabelas: [[tabela, linhas], ...]. Tudo ou nada: se não couber no aparelho, desfaz e devolve false.
  function gravaLote(lotes) { soLeitura();
    junta();
    const antes = [], cabe = () => poeCache() && (modo === 'local' || gravaFila());
    lotes.forEach(([t, rs]) => rs.forEach(r => {
      r = comCasas(t, r); if (TAB[t] && !r.usuario_id) r.usuario_id = uid;
      const k = chave(t, r), kp = t + SEP + k, l = C[t][k], muda = Object.keys(r).filter(c => !l || !igual(l[c], r[c])); antes.push([t, k, l, P[kp]]);
      if (l && !muda.length && !P[kp]) return;
      poeLinha(t, k, Object.assign({}, l, r)); enfileira(t, k, l, muda); }));
    const coube = cabe();
    if (!coube) { antes.reverse().forEach(([t, k, r, p]) => { poeLinha(t, k, r || null); poeFila(t + SEP + k, p || null); }); cabe(); }
    else { agenda(300); emite('escrita', lotes.length ? lotes[0][0] : null); }
    return coube;
  }
  const pendentes = () => Object.keys(P).length;

  // ---------- sincronização ----------
  let tE = null, ocupado = false;
  function agenda(ms) { if (modo !== 'nuvem') { if (modo === 'local' && Object.keys(P).length) { P = {}; salvaPend(); } return; } clearTimeout(tE); tE = setTimeout(enviar, ms); }
  const ehRede = e => !e || (!e.code && !e.status) || /fetch|network|timeout|load failed/i.test(e.message || '');
  // O banco ainda não tem a tabela ou a coluna (o app chegou antes da migração): nada se perde, a fila espera.
  const ehEsquema = e => !!e && /^(PGRST204|PGRST205|42P01|42703)$/.test(e.code || '');
  // Falha que passa sozinha (banco fora do ar, login vencido, disputa de gravação): espera como se fosse falta de rede.
  const passageiro = e => ehRede(e) || e.status === 401 || (!e.code && (e.status >= 500 || e.status === 429)) || /^(PGRST00|PGRST3|08|40|53|57|58|XX)/.test(e.code || '');
  let ausentes = new Set(), ausentesEm = 0;
  // Recurso novo só aparece quando o banco já tem a tabela dele (visto na última descida); na demonstração, sempre.
  const K_TEM = 'ps2:tem', tem = t => modo === 'local' || (ls.get(K_TEM) || []).indexOf(t) >= 0;
  const BLOCO = 500, MAX_RECUSAS = 40, ESPERA = [1, 5, 30, 120, 720];      // linhas por pedido; recusas seguidas antes de parar de testar uma a uma; minutos até tentar de novo
  const semLinha = new Map();      // itens da fila cuja linha não está em lugar nenhum, e desde quando
  const teimosas = new Map();      // linhas que o banco não reconheceu como tinham sido lidas, e quantas vezes seguidas
  let bloco = BLOCO;      // diminui quando um pedido não termina no prazo e volta a crescer quando a rede melhora
  const presas = () => Object.keys(P).filter(k => P[k].erro);
  // Conflito com outro aparelho costuma se resolver na descida que vem logo depois da primeira recusa: só conta como recusado, e só avisa, se voltar a ser recusado.
  const CONFLITO = /^2350[35]$/, passageira = k => P[k].n === 1 && CONFLITO.test(P[k].erro.cod), conta = () => presas().filter(k => !passageira(k)).length;
  // Pedido sem resposta conta como falta de rede: sem prazo, um só travaria a fila ou a descida até reabrir o app.
  function comPrazo(q, ms) {
    const c = typeof AbortController === 'function' ? new AbortController() : null; let tm;
    if (c && typeof q.abortSignal === 'function') q = q.abortSignal(c.signal);
    const resposta = Promise.resolve(q).then(r => { if (r && r.error && r.status) r.error = {message: r.error.message, code: r.error.code, status: r.status}; return r; });      // o status diz se foi o servidor, o login ou a rede
    return Promise.race([resposta, new Promise(ok => { tm = setTimeout(() => { ok({data: null, error: {message: 'timeout: o banco não respondeu'}}); if (c) c.abort(); }, ms); })]).finally(() => clearTimeout(tm));
  }
  const quando = (t, r) => { const v = QUANDO[t] && r[QUANDO[t]]; return v ? Date.parse(v) || 0 : 0; };
  const vazio = v => v == null || v === '', sorteado = k => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-/.test(k);
  // O que a pessoa escreveu nos dois lados fica junto. Se passar do tamanho que o banco aceita, a nota daqui vira recado.
  function juntaNota(t, c, a, d, nome) {
    const v = d.includes(a) ? d : a.includes(d) ? a : d + ' / ' + a; if (v.length <= NOTAS[t][c]) return v;
    const id = U.uuid(), kp = 'tb_recado' + SEP + id; poeLinha('tb_recado', id, {recado_id: id, usuario_id: uid, texto: ('Nota que não coube' + (nome ? ' em ' + nome : '') + ': ' + a).slice(0, 1000), criado_em: U.agora(), lido_em: null}); poeFila(kp, {t: marca(kp), i: {}, r: C.tb_recado[id]});
    return d;
  }
  const ehNota = (t, c, l, d) => !!(NOTAS[t] || {})[c] && !(c === 'dica_execucao' && (l.catalogo_id || d.catalogo_id));
  const deAntes = (p, c, x) => !!p.z && c in p.z && igual(x, p.z[c]);      // o que está no banco saiu daqui, num pedido velho
  // Linha que nasceu aqui e já está no banco: ou um envio daqui entrou sem a resposta chegar, ou outro aparelho criou a mesma (catálogo, importação, preferências). De quem é o valor de cada coluna?
  function daqui(t, k, c, p, l, d, bancoGanha) {
    const a = l[c], x = d[c], i = p.i || {}, padrao = (S.PREFERENCIAS[t] || {})[c], porHora = QUANDO[t] ? !bancoGanha : !p.s;
    if (deAntes(p, c, x)) return true;
    if (p.s && c in p.s) return !bancoGanha || igual(x, p.s[c]);      // mudou aqui depois do envio
    if (p.s && p.i && sorteado(k)) return false;      // id sorteado: a linha do banco é a que saiu daqui, e o que está diferente mudou lá depois
    if (vazio(a)) return c in i && igual(x, i[c]);
    if (vazio(x) || !p.i) return true;
    if (c in i) return igual(x, i[c]) || porHora;
    if (!ESCOLHA.has(t) || (padrao !== undefined && igual(a, padrao))) return false;
    return (!p.s && padrao !== undefined && igual(x, padrao)) || porHora;
  }
  // Linha mudada aqui por cima da que está no banco: vai só o que mudou aqui. Se o mesmo campo mudou nos dois lados, vale a mudança mais nova, quando a tabela guarda a hora;
  // quando não guarda, vale a daqui, a não ser que ela já tenha saído num envio sem resposta: aí o que está lá veio depois.
  function mescla(t, k, doBanco) {
    const kp = t + SEP + k, p = P[kp], bancoGanha = quando(t, doBanco) > p.t, b = {}, base = p.b || {}, l = Object.assign({}, C[t][k]);
    const [fc, fm] = FRACO[t] || [], apagada = id => { const q = id != null && P[fm + SEP + id]; return !!q && !!(q.del || q.tira); };      // vínculo com linha apagada aqui: no banco ele vai ficar vazio
    if (fc && apagada(doBanco[fc])) doBanco = Object.assign({}, doBanco, {[fc]: null}); if (fc && p.b && apagada(l[fc])) base[fc] = null;
    if (!p.b) Object.keys(l).forEach(c => {
      if (pkDe(t).includes(c) || c === 'usuario_id' || igual(l[c], doBanco[c])) return; const i = p.i || {}, enviada = p.s && ((p.i && sorteado(k)) || c in p.s);
      if (!enviada && !vazio(l[c]) && !vazio(doBanco[c]) && ehNota(t, c, l, doBanco) && !(c in i && igual(doBanco[c], i[c]))) l[c] = juntaNota(t, c, l[c], doBanco[c], l.nome);
      else if (!daqui(t, k, c, p, l, doBanco, bancoGanha)) return;
      base[c] = doBanco[c];
    });
    const r = Object.assign({}, l, doBanco);
    Object.keys(base).forEach(c => {
      if (igual(doBanco[c], l[c]) || (!igual(doBanco[c], base[c]) && !deAntes(p, c, doBanco[c]) && (bancoGanha || (p.s && !QUANDO[t] && !(c in p.s))))) return;
      r[c] = l[c]; b[c] = doBanco[c] == null ? null : doBanco[c];
    });
    // cada lado sozinho combina; juntos podem não combinar (pausou num aparelho e concluiu no outro). Aí os campos do grupo vêm todos do mesmo lado.
    (COMBINA[t] || []).forEach(([cs, errado, guia]) => { if (!errado(r)) return; const nosso = !guia || igual(r[guia], l[guia]);
      cs.forEach(c => { if (!(c in r)) return; const v = (nosso ? l : doBanco)[c]; r[c] = v == null ? null : v; if (nosso && !igual(l[c], doBanco[c])) b[c] = doBanco[c] == null ? null : doBanco[c]; else delete b[c]; }); });
    Object.assign(b, vaiSoltar(t, r)); const n = Object.assign({}, p, {b}); delete n.i; delete n.ja;
    poeLinha(t, k, r); poeFila(kp, Object.keys(b).length ? n : null);
    return !!P[kp];
  }
  // Uma aba por vez envia: duas mandando a mesma fila poderiam trocar a ordem das mudanças.
  async function enviar() {
    if (modo !== 'nuvem' || !sb || !sess) return;
    if (ocupado) return agenda(900);
    ocupado = true; const v = vez;
    try {
      const l = g.navigator && g.navigator.locks;
      if (!l || !l.request) await envia();
      else if (!(await l.request('ps2:envia:' + uid, {ifAvailable: true}, async k => { if (!k) return false; if (v !== vez) return true; ocupado = true; await envia(); return true; })) && pendentes()) agenda(1500);
    } finally { ocupado = false; }
  }
  async function envia() {
    const v = vez; let denovo = 0, conferir = false, passou = false; const confere = () => { conferir = true; duvida(); };
    const pede = async (q, t) => {
      const r = await comPrazo(q, 30000), e = r.error; if (v !== vez) throw {trocou: true}; junta();      // o que a outra aba mudou durante o pedido
      if (e && passageiro(e)) { denovo = ehRede(e) ? 6000 : 30000; throw e; }
      return r;
    };
    // Todas as linhas do banco com a coluna c num destes valores.
    const lePor = async (t, c, vs) => {
      const out = [];
      for (let i = 0; i < vs.length; i += 60) for (let a = 0; ; a += 1000) {
        let q = sb.from(t).select('*').in(c, vs.slice(i, i + 60)); pkDe(t).forEach(x => { q = q.order(x); });
        const {data, error} = await pede(q.range(a, a + 999)); if (error) throw error;
        data.forEach(r => out.push(r)); if (data.length < 1000) break;
      }
      return out;
    };
    // Todo pedido pode entrar no banco sem a resposta chegar, e o app pode fechar no meio. Antes de cada um, a fila guarda que ele saiu: na próxima vez, primeiro lê o que está lá.
    const avisa = f => { if (g.navigator && g.navigator.onLine === false) { denovo = 6000; throw {message: 'sem rede'}; } f(); if (!gravaFila()) emite('cheio'); };
    // A exclusão saiu e a resposta não chegou. Está lá de novo com coisa diferente do que foi apagado: outro aparelho trouxe de volta ou mexeu, e isso não se apaga.
    const mudouLa = async (t, {del, a}) => {
      const c0 = pkDe(t)[0], raiz = (await lePor(t, c0, [del[c0]])).filter(r => pkDe(t).every(c => r[c] === del[c])); if (!raiz.length) return 'sumiu';
      const fora = new Set(a.fora), la = [[t, raiz]];
      for (let n = 0; n < la.length; n++) for (const f of LEVA[la[n][0]] || []) { if (ausentes.has(f)) continue; const c = pkDe(la[n][0])[0], m = new Map(); for (const col of colunasMae(la[n][0], f)) (await lePor(f, col, la[n][1].map(r => r[c]))).forEach(r => m.set(chave(f, r), r)); if (m.size) la.push([f, Array.from(m.values())]); }
      const vistas = {}; la.forEach(([f, rs]) => { const certas = rs.filter(r => !fora.has(f + SEP + chave(f, r))); if (certas.length) vistas[f] = (vistas[f] || []).concat(certas); });
      return Object.keys(Object.assign({}, a, vistas)).some(f => f !== 'fora' && (!a[f] || !vistas[f] || digere(a[f][0], vistas[f]) !== a[f][1])) ? 'mudou' : null;
    };
    // O que vai sair da fila já precisa estar no cache: se o app fechar no meio, ou outra aba olhar, ninguém vê a linha como era antes.
    const cacheEmDia = () => { if (sujaC.size || faltaC.size) guardaCache(); };
    try {
      junta(); const ks = Object.keys(P), agora = Date.now(); if (ks.length) cacheEmDia();
      for (const t of APAGA) {
        for (const k of ks.filter(x => P[x] && (P[x].del || P[x].tira) && x.startsWith(t + SEP))) {
          if (!P[k] || !(P[k].del || P[k].tira)) continue;      // mudou enquanto a anterior ia
          const m = P[k].t, ex = P[k].tira || P[k], {del, so} = ex, poe = o => { const p = P[k]; if (!p) return; if (p.tira) { if (!igual(p.tira.del, del)) return; const n = Object.assign({}, p); if (o) n.tira = Object.assign({}, p.tira, o); else delete n.tira; poeFila(k, n); } else if (p.del && p.t === m) poeFila(k, o ? Object.assign({}, p, o) : null); };
          const la = ex.foi && ex.a ? await mudouLa(t, ex) : null; if (la) { if (la === 'mudou') confere(); poe(null); if (la !== 'mudou') levou(t, partes(k)[1], ex.leva); continue; }
          cacheEmDia();
          avisa(() => poe({foi: 1}));
          const q = sb.from(t).delete().match(del), {data, error} = await pede(so ? q.is(so, null).select(pkDe(t)[0]) : q);
          if (error || (so && data && !data.length)) confere();      // recusada, ou não estava mais por fazer: a linha continua lá, sem ter mudado, e só a conta inteira a traz de volta
          poe(null);
          if (error) console.warn('o banco não deixou apagar', t, error);
          else if (!so || !data || data.length) levou(t, partes(k)[1], ex.leva);
        }
      }
      for (const t of ORDEM) {
        if (ks.some(x => P[x] && P[x].tira && x.startsWith(t + SEP))) denovo = denovo || 800;      // apagada e criada de novo durante o envio: primeiro apaga
        const meus = ks.filter(x => P[x] && !P[x].del && !P[x].tira && x.startsWith(t + SEP)), idDe = x => x.k.slice(t.length + 1); let recusas = 0;
        // Durante cada espera a pessoa pode ter apagado a linha, ou apagado e criado de novo ela ou a mãe dela. Conferido depois de toda resposta e antes de todo pedido: essa não vai agora, primeiro vai a exclusão.
        const vivas = itens => { const tem = temTira(); return itens.filter(x => { const p = P[x.k], l = C[t][idDe(x)]; if (!p || p.del || !l) return false; if (!p.tira && !(tem && sob(t, l))) return true; denovo = denovo || 800; return false; }); }, viva = x => vivas([x]).length > 0;
        if (!meus.length || ausentes.has(t)) continue;
        cacheEmDia();
        let lote = []; meus.forEach(k => { const r = C[t][k.slice(t.length + 1)]; if (r) { semLinha.delete(k); lote.push({k, m: P[k].t, r, vez: !P[k].erro || P[k].prox <= agora}); return; }
          // só a fila chegou até aqui: a aba que mudou a linha ainda pode devolvê-la ao cache, então espera um pouco antes de desistir
          const desde = semLinha.get(k) || agora; if (agora - desde < 6e4) { semLinha.set(k, desde); denovo = denovo || 5000; } else { semLinha.delete(k); poeFila(k, null); } });
        // Lê como está no banco agora: linha que já existia, linha com envio sem resposta e linha da fila de uma versão anterior. Daí em diante vai só o que mudou aqui.
        const pk = pkDe(t), cp = pk.length > 1 && pk[0] === 'usuario_id' ? pk[1] : pk[0], ler = lote.filter(x => { const p = P[x.k]; return p.b ? x.vez : p.s || p.ja || !p.i; });
        if (ler.length) {
          let la; try { la = new Map((await lePor(t, cp, Array.from(new Set(ler.map(x => x.r[cp]))))).map(r => [chave(t, r), r])); } catch (e) { if (ehEsquema(e)) continue; throw e; }
          ler.forEach(x => { const id = idDe(x), p = P[x.k], d = la.get(id); x.fora = true; if (!viva(x)) return; x.s0 = p.s;
            if (d) { if (mescla(t, id, d)) { x.fora = false; x.d = d; } return; }
            if (p.b) { confere(); return; }      // apagada em outro aparelho: a descida traz de volta com o que depende dela
            const n = Object.assign({}, p, {i: p.i || {}}); x.cega = p.ja; delete n.s; delete n.ja; poeFila(x.k, n); x.fora = false; });
        }
        lote = vivas(lote.filter(x => !x.fora && !(P[x.k] && P[x.k].b && !x.vez))); if (!lote.length) continue;
        const copia = x => { x.r = C[t][idDe(x)]; x.m = P[x.k].t; }; lote.forEach(copia);
        const mae = x => MAE[t] ? x.r[MAE[t]] : '', velhas = lote.filter(x => P[x.k].b), novas = lote.filter(x => !P[x.k].b);
        // Vai a linha como está neste instante, e não como estava quando o envio começou: o que a pessoa mudou esperando os outros pedidos vai junto, e "s" diz a verdade.
        const sai = itens => { junta(); itens = vivas(itens); if (itens.length) avisa(() => itens.forEach(x => { copia(x); const p = P[x.k], z = x.s0 && Object.keys(x.s0).length ? {z: Object.assign({}, p.z, x.s0)} : null; poeFila(x.k, Object.assign({}, p, {s: {}}, z)); })); return itens; };
        const naoFoi = x => { const p = P[x.k]; if (!p || !p.s) return; const n = Object.assign({}, p); delete n.s; poeFila(x.k, n); };      // o banco respondeu que não gravou
        // Entrou. Se a linha mudou enquanto o pedido ia, o que falta mandar é a diferença para o que acabou de entrar.
        const entrou = (x, foi) => {
          const p = P[x.k]; passou = true; if (!p) return; if (!viva(x)) { denovo = denovo || 800; return; }
          const l = C[t][idDe(x)], b = {}; Object.keys(p.b || l).forEach(c => { const v = c in foi ? foi[c] : p.b ? p.b[c] : null; if (!igual(l[c], v)) b[c] = v == null ? null : v; }); Object.assign(b, vaiSoltar(t, l));
          if (!Object.keys(b).length) return poeFila(x.k, null);
          const n = Object.assign({}, p, {b}); ['i', 's', 'z', 'ja'].forEach(c => delete n[c]); poeFila(x.k, n); denovo = denovo || 800;
        };
        const recusa = (x, e, testada) => { naoFoi(x); if (testada) recusas++; if (guardaRecusa(t, x, e, testada)) confere(); };
        // Um pedido com várias linhas. Linha nova só entra se a chave estiver livre: quem já está lá nunca é coberto.
        const cria = async itens => {
          const {data, error} = await pede(sb.from(t).upsert(itens.map(x => x.r), {onConflict: pk.join(','), ignoreDuplicates: true, defaultToNull: false}).select(pk.join(','))); if (error) return error;      // coluna que falta numa linha fica com o padrão do banco
          const novos = new Set(data.map(r => chave(t, r)));
          itens.forEach(x => { if (novos.has(idDe(x))) return entrou(x, x.r); if (!viva(x)) return; const p = P[x.k];
            if (x.cega) return recusa(x, {code: '23505', message: 'a linha existe no banco, mas não aparece para esta conta'}, true);
            const n = Object.assign({}, p, {ja: 1}); if (x.s0) n.s = Object.assign({}, p.s, x.s0); else delete n.s; poeFila(x.k, n); denovo = 50; });
          return null;
        };
        const ordena = async itens => {
          const cols = pk.concat('usuario_id', MAE[t], 'ordem', OBRIGA[t]), foi = itens.map(x => cols.reduce((o, c) => { if (x.r[c] != null) o[c] = x.r[c]; return o; }, {}));
          const {error} = await pede(sb.from(t).upsert(foi, {onConflict: pk.join(','), defaultToNull: false})); if (error) return error;
          itens.forEach((x, i) => { entrou(x, foi[i]); }); return null;
        };
        const manda = async (itens, como) => {
          const ini = Date.now(); let e; itens = sai(itens); if (!itens.length) return null;
          try { e = await como(itens); }
          catch (e2) { if (/^timeout/.test((e2 && e2.message) || '')) bloco = Math.max(10, Math.ceil(Math.min(bloco, itens.length) / 4)); throw e2; }
          if (itens.length >= bloco && Date.now() - ini < 5000) bloco = Math.min(BLOCO, bloco * 2);
          if (e) itens.forEach(naoFoi);
          return e;
        };
        // Devolve true se o banco ainda não tem a tabela ou a coluna: fica tudo na fila até ele ser atualizado.
        const emBlocos = async (itens, como) => {
          if (itens.length > bloco && MAE[t]) itens.sort((a, b) => mae(a) < mae(b) ? -1 : mae(a) > mae(b) ? 1 : 0);      // irmãs no mesmo pedido
          for (let i = 0, fim; i < itens.length; i = fim) {
            fim = Math.min(itens.length, i + bloco); while (MAE[t] && fim < itens.length && fim - i < BLOCO && mae(itens[fim]) === mae(itens[fim - 1])) fim++;
            const bl = itens.slice(i, fim).filter(x => P[x.k] && !P[x.k].del); if (!bl.some(x => x.vez)) continue;
            const e = await manda(bl, como); if (!e) continue;
            if (ehEsquema(e)) { console.warn('o banco ainda não aceita', t, e.message); return true; }
            // uma linha ruim não segura as outras: tenta por grupo de irmãs e, no grupo recusado, uma a uma
            const grupos = new Map(); bl.forEach(x => { const c = MAE[t] ? mae(x) : x.k; if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push(x); });
            for (const gr of grupos.values()) {
              if (!gr.some(x => x.vez)) continue;
              if (recusas >= MAX_RECUSAS) { gr.forEach(x => { if (x.vez) recusa(x, e, false); }); continue; }
              let eg = e; if (gr.length > 1 && gr.length < bl.length && !(eg = await manda(gr, como))) continue;
              // lugar repetido na ordem: espera a descida acertar o grupo todo, em vez de deixar passar umas e trocar a sequência
              if (MAE[t] && gr.length > 1 && eg.code === '23505' && !gr.some(x => P[x.k] && P[x.k].n)) { gr.forEach(x => recusa(x, eg, true)); continue; }
              for (const x of gr) { if (!x.vez) continue; const e1 = bl.length > 1 ? await manda([x], como) : e; if (e1) recusa(x, e1, true); }
            }
          }
          return false;
        };
        // Linha que já existe: muda só as colunas daqui, e só se elas ainda estiverem no banco como acabaram de ser lidas. Se outro aparelho mexeu nesse meio-tempo, lê de novo e junta.
        const troca = async x => {
          const p = P[x.k], l = C[t][idDe(x)]; if (!p || !p.b || !l) return null;
          const foi = {}, olha = new Set(); Object.keys(p.b).forEach(c => { foi[c] = l[c] == null ? null : l[c]; olha.add(c); });
          (COMBINA[t] || []).forEach(([cs]) => { if (cs.some(c => c in foi)) cs.forEach(c => olha.add(c)); });
          let q = sb.from(t).update(foi).match(pk.reduce((o, c) => { o[c] = l[c]; return o; }, {}));
          if ((teimosas.get(x.k) || 0) < 3) olha.forEach(c => { const v = x.d[c]; if (!(c in x.d)) return; if (v == null) q = q.is(c, null); else if (typeof v !== 'object' && String(v).length <= 200) q = q.eq(c, v); });
          const {data, error} = await pede(q.select(pk.join(','))); if (error) { naoFoi(x); return error; }
          if (data.length) { teimosas.delete(x.k); entrou(x, foi); } else { teimosas.set(x.k, (teimosas.get(x.k) || 0) + 1); naoFoi(x); denovo = 50; }
          return null;
        };
        if (velhas.length) {
          // quem sai do lugar vai antes, num pedido só; as novas entram por último, nos lugares que ficaram livres
          const mexem = MAE[t] ? velhas.filter(x => 'ordem' in P[x.k].b || MAE[t] in P[x.k].b) : [];
          if (mexem.length > 1 && await emBlocos(mexem, ordena)) continue;
          const fecha = x => !!ABERTA[t] && C[t][idDe(x)] && C[t][idDe(x)][ABERTA[t][1]] != null, restam = velhas.filter(x => P[x.k] && P[x.k].b && !(P[x.k].erro && P[x.k].prox > agora)); let semColuna = false;
          for (const gr of [restam.filter(fecha), restam.filter(x => !fecha(x))]) for (let i = 0; i < gr.length && !semColuna; i += 6) {      // fecha a antiga antes de abrir a nova
            const seis = sai(gr.slice(i, i + 6)), res = await Promise.allSettled(seis.map(troca)), caiu = res.find(y => y.status === 'rejected'); if (caiu) throw caiu.reason;
            res.forEach((y, n) => { if (!y.value) return; if (ehEsquema(y.value)) { semColuna = true; console.warn('o banco ainda não aceita', t, y.value.message); } else recusa(seis[n], y.value, true); });
          }
        }
        if (ABERTA[t]) { const f = ABERTA[t][1]; novas.sort((a, b) => (a.r[f] == null) - (b.r[f] == null)); }
        await emBlocos(novas, cria);
      }
      estado.erro = null; estado.sinc = 'ok';
    } catch (e) { if (v !== vez) return; estado.sinc = 'offline'; estado.erro = e && e.message; if (!denovo) denovo = 30000; }
    finally {
      ocupado = false;
      if (v === vez) {
        const ps = presas(); estado.rejeitados = conta();
        if (passou) ps.filter(k => P[k].erro.cod === '23503').forEach(k => { P[k].prox = 0; sujaFila(k); denovo = denovo || 800; });      // o que faltava pode ter acabado de entrar
        if (!denovo && ps.length) denovo = Math.max(6e4, Math.min.apply(null, ps.map(k => P[k].prox)) - Date.now());
        if (!pendentes()) tiraChave(K_COPIA);      // o que veio de "Trazer meus dados" já está na conta: a cópia sai e deixa lugar para o histórico
        cacheEmDia(); if (!gravaFila()) emite('cheio');      // primeiro o cache: a linha que saiu da fila já precisa estar nele
        emite('sinc');
      }
    }
    if (denovo) agenda(denovo);
    if (conferir) baixarNova();
  }
  // Linha recusada nunca sai da fila: fica guardada no aparelho e tenta de novo, cada vez mais espaçado. Devolve true se vale baixar e conferir: outro aparelho pode ter criado a mesma linha, ocupado o lugar dela ou apagado a mãe.
  function guardaRecusa(t, x, error, testada) {
    const p = P[x.k]; if (!p || p.t !== x.m) return false;
    const conflito = CONFLITO.test(error.code || ''), nova = !p.erro;
    if (nova) { console.warn('linha recusada pelo banco', t, error); p.desde = p.desde || Date.now(); }
    p.erro = {cod: error.code || '', msg: error.message || ''}; if (testada) p.n = (p.n || 0) + 1;
    p.prox = Date.now() + (testada ? ESPERA[Math.min(p.n, ESPERA.length) - 1] * 6e4 : 0); sujaFila(x.k);
    if (conflito ? testada && p.n === 2 : nova) emite('rejeitado', {tabela: t, erro: error.message});
    return testada && p.n === 1 && conflito;
  }
  const recusados = () => presas().map(kp => { const [tabela, k] = partes(kp); return {tabela, chave: k, linha: C[tabela][k] || null, erro: P[kp].erro.msg, desde: new Date(P[kp].desde).toISOString(), passageira: passageira(kp)}; });
  // Saída para o que não tem conserto: desiste das linhas recusadas (itens de recusados(), ou todas) e volta ao que está no banco. Não se desfaz.
  function descarta(lista) {
    junta();
    (lista || recusados()).forEach(({tabela: t, chave: k}) => { const kp = t + SEP + k, p = P[kp]; if (!p || !p.erro) return;
      poeLinha(t, k, p.b && C[t][k] ? Object.assign({}, C[t][k], p.b) : null); poeFila(kp, null); });
    estado.rejeitados = conta(); salvaPend(); salvaCache(); emite('dados');
    return baixarTudo();
  }
  // Outro aparelho já criou esta mesma linha com outro id: a daqui assume o id do banco, e o que apontava para ela acompanha.
  // Campo vazio de um lado não apaga o preenchido do outro.
  function adota(t, local, doBanco) {
    const c = pkDe(t)[0], velho = local[c], novoId = doBanco[c], p = P[t + SEP + velho], b = {}, r = Object.assign({}, doBanco), vale = quando(t, doBanco) <= hora(p);
    Object.keys(local).forEach(x => {
      const a = local[x], d = doBanco[x]; if (x === c || igual(a, d)) return;
      let v = vale ? a : d; if (x !== (FRACO[t] || [])[0]) { if (a == null || a === '') v = d; else if (d == null || d === '') v = a; }
      if (a && d && ehNota(t, x, local, doBanco)) v = juntaNota(t, x, a, d, local.nome);
      if (!igual(v, d)) { r[x] = v; b[x] = d == null ? null : d; }
    });
    poeLinha(t, velho, null); poeFila(t + SEP + velho, null);
    poeLinha(t, novoId, r); if (Object.keys(b).length) poeFila(t + SEP + novoId, {t: hora(p) || marca(t + SEP + novoId), b});
    ORDEM.forEach(f => { if (f === t) return;
      [c].concat(f === 'tb_exercicio_substituto' && t === 'tb_exercicio' ? ['substituto_exercicio_id'] : []).forEach(col => de(f, col, velho).slice().forEach(r => {
        const k = chave(f, r), r2 = Object.assign({}, r, {[col]: novoId}), k2 = chave(f, r2), q = P[f + SEP + k];
        poeLinha(f, k, null); poeLinha(f, k2, r2); if (!q) return; if (k === k2) return enfileira(f, k, r, [col]);
        poeFila(f + SEP + k, null); poeFila(f + SEP + k2, {t: marca(f + SEP + k2), i: q.i || {}}); })); });
  }

  // ---------- descida ----------
  const TROCOU = {trocou: true, message: 'a conta mudou'};
  async function pagina(t, ms, v) {
    const out = []; let a = 0;
    for (;;) {
      let q = sb.from(t).select('*'); pkDe(t).forEach(c => { q = q.order(c); });
      const {data, error} = await comPrazo(q.range(a, a + 999), ms); if (v !== vez) throw TROCOU;      // a página pode ter vindo com o login da outra conta
      if (error) throw error;
      out.push.apply(out, data); if (data.length < 1000) return out; a += 1000;
    }
  }
  // Uma leitura com erro ou sem resposta tenta mais duas vezes sozinha, sem refazer as outras. Devolve null se o banco ainda não tem a tabela.
  async function le(t) {
    const v = vez;
    for (let i = 0; ; i++) {
      try { return await pagina(t, [10000, 15000, 30000][i], v); }
      catch (e) {
        if (v !== vez) throw TROCOU; if (ehEsquema(e)) return null;
        if (i === 2 || (ehRede(e) && !/timeout/.test(e.message || ''))) { if (TAB[t] || ehRede(e)) throw e; return []; }      // lista fixa que não veio: fica a do aparelho
        await new Promise(ok => setTimeout(ok, 400 * (i + 1))); if (v !== vez) throw TROCOU;
      }
    }
  }
  // Pergunta ao banco o que mudou desde a marca "de"; sem ela, só pede a marca de agora, e a conta inteira é lida depois. Devolve null se o banco ainda não tem a função, ou se ela falhou: baixa tudo, sem marca.
  let semFuncaoEm = 0;
  async function leMudancas(de) {
    const v = vez; if (typeof sb.rpc !== 'function' || Date.now() - semFuncaoEm < 36e5) return null;
    for (let i = 0; ; i++) {
      const {data: m, error: e} = await comPrazo(sb.rpc('fn_mudancas', de ? {p_desde: de.n, p_epoca: de.e} : {}), [10000, 15000, 30000][i]); if (v !== vez) throw TROCOU;
      if (!e) { if (m && m.epoca && m.ate > 0 && Array.isArray(m.tabelas) && (m.tudo || (de && m.chaves && m.linhas))) return m; semFuncaoEm = Date.now(); return null; }
      if (/^(PGRST202|42883)$/.test(e.code || '')) { semFuncaoEm = Date.now(); return null; }
      if (ehRede(e) && !/timeout/.test(e.message || '')) throw e;
      if (i === 2) { if (ehRede(e)) throw e; return null; }
      await new Promise(ok => setTimeout(ok, 400 * (i + 1))); if (v !== vez) throw TROCOU;
    }
  }
  // Dá para baixar só o que mudou? Não: sem marca, com dúvida, há mais de uma semana (ou com o relógio voltando), com linha apagada e criada de novo na fila, ou com item da fila que não diz o que o banco tinha.
  const SEMANA = 6048e5, podeSo = () => { const d = sinc ? Date.now() - sinc.em : -1; return !duvidou && d >= 0 && d < SEMANA && !temTira() && Object.keys(P).every(k => P[k].del || P[k].b || P[k].i); };
  // A tabela t como está no banco, montada com o que já se tem: as linhas daqui sem o que está na fila, com as mudadas (m) por cima.
  function retrato(t, m) {
    const mudou = new Set(m.chaves[t]), out = [];
    Object.keys(C[t]).forEach(k => { if (mudou.has(k)) return; const p = P[t + SEP + k]; if (!p) out.push(C[t][k]); else if (p.b) out.push(Object.assign({}, C[t][k], p.b)); });
    return out.concat(m.linhas[t] || []);
  }
  let descida = null, ultima = 0, tB = null, falhas = 0;
  // Uma descida por vez: quem chama no meio espera a que está em curso. Sempre termina; se falhar, tenta de novo sozinha mais tarde.
  function baixar() {
    if (modo !== 'nuvem' || !sess) return Promise.resolve(false);
    if (descida) return descida;
    clearTimeout(tB); const d = descida = desce().finally(() => { if (descida === d) descida = null; });
    return d;
  }
  // Uma leitura que começou depois do pedido: a que está em curso pode ter lido o banco antes da mudança do outro aparelho. false = não deu, ou a conta mudou na espera.
  async function baixarNova() { const v = vez; if (descida) await descida; const ok = v === vez && await baixar(); return ok && v === vez; }
  // A conta inteira, mesmo que a marca valha. É o "Sincronizar agora" dos Ajustes.
  const baixarTudo = () => { duvida(); return baixarNova(); };
  async function desce() {
    const v = vez, limpa = !pendentes(); let tinhaDuvida = false;
    try {
      junta(); mexidas.clear(); levadas.clear();
      presas().forEach(k => { P[k].prox = 0; });      // abriu o app, voltou a rede ou tocou em sincronizar: tenta de novo tudo que foi recusado
      // tabela que o banco ainda não tem não derruba o resto: ela fica como está neste aparelho, e só volta a ser pedida de hora em hora
      const todas = DOM.concat(ORDEM), de = podeSo() ? sinc : null; tinhaDuvida = duvidou; duvidou = false;
      const m = await leMudancas(de), tinha = ls.get(K_TEM) || [], cobre = ts => ORDEM.every(t => ts.includes(t) === m.tabelas.includes(t)), so = !!m && !m.tudo && cobre(tinha);      // o banco ganhou ou perdeu tabela: a lista do que mudou não basta
      const confere = !estado.baixou || Date.now() - ausentesEm > 36e5 || (!!m && !so && !cobre(tinha));
      let res = so ? [] : await Promise.all(todas.map(t => !confere && ausentes.has(t) ? null : le(t)));
      if (v !== vez) return false;
      junta();
      if (so) { ausentes = new Set(todas.filter(t => !tinha.includes(t))); const naFila = new Set(Object.keys(P).map(k => partes(k)[0])); res = todas.map(t => TAB[t] && (m.chaves[t] || naFila.has(t)) ? retrato(t, m) : null); }
      else {
        const eram = ausentes.size; ausentes = new Set(todas.filter((t, i) => res[i] === null)); if (confere) ausentesEm = Date.now();
        ls.set(K_TEM, todas.filter(t => !ausentes.has(t)));
        if (ausentes.size && ausentes.size !== eram) console.warn('tabelas que o banco ainda não tem:', Array.from(ausentes).join(', '));
      }
      // Linha que mudou aqui durante a descida fica como está, e o que veio do banco para ela é deixado de lado. Se era diferente, a marca não pode passar por cima: a mudança do outro aparelho nela nunca mais viria.
      let deixou = false; const deixa = (t, novo) => { if (!deixou) mexidas.forEach(kp => { if (!kp.startsWith(t + SEP)) return; const id = kp.slice(t.length + 1), la = novo[id], l = C[t][id];
        if (so ? (m.chaves[t] || []).includes(id) : la && l ? Object.keys(la).some(c => !igual(la[c], l[c])) : la || (l && !(P[kp] && !P[kp].b))) deixou = true; }); };
      const antes = Object.assign({}, C), voltam = [], corta = new Set(), temSob = levadas.size > 0 || temTira(), embaixo = (t, r) => temSob && sob(t, r, corta), soltas = new Set(Array.from(levadas).concat(Object.keys(P).filter(k => P[k].del || P[k].tira)));
      todas.forEach((t, i) => {
        if (res[i] === null || (!TAB[t] && !res[i].length)) return;      // lista fixa vazia no servidor: fica a da semente
        const novo = {}; res[i].forEach(r => { novo[chave(t, r)] = r; });
        if (TAB[t]) deixa(t, novo);
        if (UNICA[t]) {
          const nat = r => UNICA[t].map(c => r[c]).join('|'), mapa = new Map(res[i].map(r => [nat(r), r]));
          Object.keys(P).filter(k => k.startsWith(t + SEP) && !P[k].del).forEach(k => { const id = k.slice(t.length + 1), l = C[t][id], b = l && !novo[id] && mapa.get(nat(l)); const kb = b && t + SEP + chave(t, b); if (b && !P[kb] && !mexidas.has(kb)) adota(t, l, b); });
        }
        if (TAB[t]) {
          // vínculo com uma linha que esta conta apagou: o retrato pode ser de antes de o banco esvaziar
          const [fc, fm] = FRACO[t] || []; if (fc && SOLTA[fm] === t && soltas.size) Object.keys(novo).forEach(id => { const x = novo[id], l = C[t][id]; if (x[fc] != null && soltas.has(fm + SEP + x[fc])) novo[id] = Object.assign({}, x, {[fc]: l && !P[t + SEP + id] ? l[fc] : null}); });
          // o banco ainda mostra o que estava debaixo de uma linha apagada e criada de novo aqui: vale o daqui, e o que não foi recriado não volta
          if (temSob) Object.keys(novo).forEach(id => { if (!embaixo(t, novo[id])) return; if (!C[t][id]) { delete novo[id]; corta.add(t + SEP + id); } else if (embaixo(t, C[t][id])) novo[id] = C[t][id]; });
          // o que esta conta mudou aqui vale mais que o retrato do banco: o que está na fila e o que subiu depois que a descida começou
          Object.keys(P).forEach(kp => { if (!kp.startsWith(t + SEP)) return; const id = kp.slice(t.length + 1), p = P[kp];
            if (p.del) { delete novo[id]; return; } if (!C[t][id]) return;
            if (mexidas.has(kp)) { novo[id] = C[t][id]; return; }      // mudou depois que a descida começou: o retrato pode ser de antes, e quem confere com o banco é o envio
            if (!novo[id]) { if (p.b) { const q = Object.assign({}, p, {i: p.b}); delete q.b; delete q.s; poeFila(kp, q); } voltam.push([t, id]); }      // não está no banco: vai inteira
            else if (!p.tira && !embaixo(t, C[t][id])) mescla(t, id, novo[id]);
            novo[id] = C[t][id]; });
          mexidas.forEach(kp => { if (!kp.startsWith(t + SEP) || P[kp]) return; const id = kp.slice(t.length + 1); if (C[t][id]) novo[id] = C[t][id]; else delete novo[id]; });
        }
        C[t] = novo; toca(t);
      });
      const nada = so && res.every(x => x === null); if (!nada) { poda(); conserta(antes, voltam); }
      // A conferência: sem nada na fila nem mexido no caminho, cada tabela tem de ter aqui tantas linhas quantas tem no banco. Se não tem, baixa tudo agora.
      if (so && !deixou && !mexidas.size && !pendentes() && Object.keys(m.contas || {}).some(t => C[t] && Object.keys(C[t]).length !== m.contas[t])) { console.warn('o aparelho e o banco não batem: baixando tudo'); duvida(); return desce(); }
      const marca = m && (so || cobre(todas.filter(t => !ausentes.has(t)))) ? {e: m.epoca, n: m.ate, em: so ? de.em : Date.now()} : null;
      if (duvidou) sinc = null;      // a dúvida apareceu no meio desta descida: a próxima baixa tudo
      else if (so) { if (deixou) sinc = maisVelha(sinc, de); else if (sinc && sinc.e === de.e && sinc.n >= de.n) sinc = Object.assign(marca, {em: Math.min(sinc.em, de.em)}); }      // o guardado de outra aba pode ter trazido uma marca anterior à do pedido: vale ela
      else sinc = deixou ? maisVelha(sinc, marca) : marca;
      estado.baixou = true; estado.limpa = limpa && !mexidas.size && !pendentes(); estado.sinc = 'ok'; estado.erro = null; estado.rejeitados = conta(); ultima = Date.now(); falhas = 0; vigia();
      if (!nada || sujaC.size) guardaCache(); if (sujaP.size || pendentes()) salvaPend(); emite('dados'); if (pendentes()) agenda(100);
      return true;
    } catch (e) {
      if (v !== vez) return false;
      if (tinhaDuvida) duvida();
      estado.sinc = 'offline'; estado.erro = (e && e.message) || 'sem conexão'; emite('sinc');
      clearTimeout(tB); tB = setTimeout(baixar, [10000, 30000, 120000, 600000][Math.min(falhas++, 3)]);
      return false;
    }
  }
  // O que foi apagado aqui leva junto as filhas que o retrato do banco ainda trazia.
  function poda() {
    const corta = (t, id) => (LEVA[t] || []).forEach(f => { const c = pkDe(t)[0]; [c].concat(f === 'tb_exercicio_substituto' ? ['substituto_exercicio_id'] : []).forEach(col => de(f, col, id).slice().forEach(r => {
      const k = chave(f, r); if (P[f + SEP + k]) return; poeLinha(f, k, null); corta(f, k); })); });
    new Set(Array.from(mexidas).concat(Object.keys(P).filter(k => P[k].del))).forEach(kp => { const [t, id] = partes(kp); if (LEVA[t] && !C[t][id]) corta(t, id); });
    // cada tabela é lida num instante: se a mãe foi apagada entre uma leitura e outra, a filha que veio não tem onde ficar
    ORDEM.forEach(t => { if (SOBE[t]) linhas(t).slice().forEach(r => { const k = chave(t, r); if (!P[t + SEP + k] && SOBE[t].some(([c, m]) => r[c] != null && !C[m][r[c]])) poeLinha(t, k, null); }); });
  }
  // Põe a fila de acordo com o que outro aparelho fez enquanto este estava longe, para o banco não recusar.
  function conserta(antes, voltam) {
    const mexe = (t, r, o) => { const k = chave(t, r), kp = t + SEP + k, p = P[kp]; poeLinha(t, k, Object.assign({}, r, o)); enfileira(t, k, r, Object.keys(o)); if (p && p.n) { P[kp].n = p.n; P[kp].desde = p.desde; } };
    // 1. Mudou aqui, mas a mãe (ou a própria linha) foi apagada em outro aparelho: o que a pessoa registrou volta com tudo de que depende.
    const volta = (t, id) => { const kp = t + SEP + id, r = antes[t] && antes[t][id]; if (C[t][id] || !r || (P[kp] && P[kp].del) || ausentes.has(t)) return; poeLinha(t, id, r); poeFila(kp, {t: marca(kp), i: {}}); vinculos(t, r); filhas(t, id); };
    const vinculos = (t, r) => {
      const f = FRACO[t]; if (f && r[f[0]] != null && !C[f[1]][r[f[0]]] && !ausentes.has(f[1])) mexe(t, r, {[f[0]]: null});
      (FIRME[t] || []).forEach(([c, m]) => { if (r[c] == null) return; const id = m === 'tb_regiao_monitorada' ? r.usuario_id + '|' + r[c] : r[c]; volta(m, id); });
    };
    const filhas = (t, id) => { if (t === 'tb_importacao') return; const c = pkDe(t)[0]; (LEVA[t] || []).forEach(f => Object.keys(antes[f] || {}).forEach(k => { const r = antes[f][k]; if (r[c] === id) volta(f, k); })); };
    voltam.forEach(([t, id]) => { if (LEVA[t]) filhas(t, id); });
    Object.keys(P).forEach(kp => { const [t, id] = partes(kp), r = P[kp] && !P[kp].del && C[t][id]; if (r) vinculos(t, r); });
    // 2. Plano, fase ou ciclo aberto nos dois aparelhos: fica o que começou por último e, no empate, o daqui. O outro é fechado, com tudo dentro.
    Object.keys(ABERTA).forEach(t => { const [ini, fim] = ABERTA[t], daqui = r => P[t + SEP + chave(t, r)] ? P[t + SEP + chave(t, r)].t : 0, ab = linhas(t).filter(r => r[fim] == null); if (ab.length < 2) return;
      ab.sort((a, b) => a[ini] < b[ini] ? 1 : a[ini] > b[ini] ? -1 : daqui(b) - daqui(a)); const vespera = U.addDias(ab[0][ini], -1);
      ab.slice(1).forEach(r => mexe(t, r, {[fim]: r[ini] > vespera ? r[ini] : vespera})); });
    // 3. Dois aparelhos puseram uma linha no mesmo lugar da ordem: a daqui vai para o próximo lugar livre.
    Object.keys(MAE).forEach(t => { const m = MAE[t], maes = new Set();
      Object.keys(P).forEach(kp => { if (kp.startsWith(t + SEP) && !P[kp].del && C[t][kp.slice(t.length + 1)]) maes.add(C[t][kp.slice(t.length + 1)][m]); });
      maes.forEach(id => { const irmas = de(t, m, id).slice(), move = r => { const p = P[t + SEP + chave(t, r)]; return p && (!p.b || 'ordem' in p.b); }, usadas = new Set(irmas.filter(r => !move(r)).map(r => +r.ordem));
        irmas.filter(move).sort((a, b) => a.ordem - b.ordem).forEach(r => { let o = +r.ordem; while (usadas.has(o)) o++; usadas.add(o); if (o !== +r.ordem) mexe(t, r, {ordem: o}); }); }); });
  }

  // ---------- outro aparelho aberto ao mesmo tempo ----------
  // Com o app à vista, um pedido pequeno pergunta de tempos em tempos se os treinos e os registros (água, sono, peso) de ontem e hoje mudaram; só se mudaram é que baixa. Sem isto, dois aparelhos abertos não se viam e abriam dois registros do mesmo treino.
  let tV = null, mexeu = Date.now(), vistaEm = 0, diferenca = null, insistiu = null;
  const vigia = () => { clearTimeout(tV); if (modo === 'nuvem' && sess) tV = setTimeout(() => espia().then(vigia), Date.now() - mexeu < 6e5 ? 15000 : 60000); };
  async function espia() {
    if (modo !== 'nuvem' || !sess || !estado.baixou || descida || ocupado || (g.document && g.document.visibilityState === 'hidden') || (g.navigator && g.navigator.onLine === false)) return;
    const v = vez, desde = U.addDias(hoje(), -1), dif = []; vistaEm = Date.now();
    const compara = (t, daqui, la, c) => { const m = new Map(la.map(r => [chave(t, r), r])), naFila = k => !!P[t + SEP + k]; c = c || 'concluida_em';
      la.forEach(r => { const k = chave(t, r), l = C[t][k]; if (!naFila(k) && (!l || !igual(l[c], r[c]))) dif.push(k + (r[c] == null ? '' : r[c])); });
      daqui.forEach(l => { const k = chave(t, l); if (!m.has(k) && !naFila(k)) dif.push('-' + k); }); };
    try {
      const a = await comPrazo(sb.from('tb_sessao').select('sessao_id,concluida_em').gte('data_sessao', desde).limit(500), 8000); if (a.error || v !== vez || descida) return;
      compara('tb_sessao', a.data.length < 500 ? linhas('tb_sessao').filter(r => r.data_sessao >= desde) : [], a.data);
      const d = await comPrazo(sb.from('tb_medicao').select('medicao_id,valor').gte('data_medicao', desde).limit(200), 8000); if (d.error || v !== vez || descida) return;
      if (d.data.length < 200) compara('tb_medicao', linhas('tb_medicao').filter(r => r.data_medicao >= desde), d.data, 'valor');
      const itens = [].concat(...a.data.filter(r => r.concluida_em == null).map(r => de('tb_sessao_exercicio', 'sessao_id', r.sessao_id).map(x => x.sessao_exercicio_id))).slice(0, 60);
      if (!dif.length && itens.length) {
        const b = await comPrazo(sb.from('tb_serie').select('serie_id,concluida_em').in('sessao_exercicio_id', itens).limit(1000), 8000); if (b.error || v !== vez || descida) return;
        if (b.data.length < 1000) compara('tb_serie', [].concat(...itens.map(i => de('tb_serie', 'sessao_exercicio_id', i))), b.data);
      }
    } catch (e) { return; }
    const d = dif.sort().join(); if (d && d !== diferenca) await baixar(); else if (d && sinc && d !== insistiu) { insistiu = d; await baixarTudo(); }      // a mesma diferença depois de baixar o que mudou: baixa tudo, uma vez
    if (v === vez) diferenca = d || null;
  }

  // ---------- login ----------
  async function iniciar(cfg) {
    if (cfg && cfg.url && cfg.chave && g.supabase) {
      modo = 'nuvem'; estado.sinc = 'ligando'; cfgN = cfg;
      // Com sessão guardada, abre na hora com os dados do aparelho e a biblioteca confirma ou renova o token por trás.
      // Esperar getSession() sem rede e com o token vencido (ele dura 1 h) leva ~25 s e devolve "sem sessão": a pessoa caía no login na academia.
      const guardada = sessaoGuardada(), temLink = /[#?&](access_token|code|error|error_code|type)=/.test(g.location ? g.location.hash + g.location.search : '');
      if (guardada && !temLink) define(guardada);
      else {
        const link = avulso({detectSessionInUrl: true}); link.auth.onAuthStateChange((ev, s) => { if (ev !== 'PASSWORD_RECOVERY' || !s || (uid && uid !== s.user.id)) return; if (!uid) abre(s); emite('recuperacao'); });
        const {data} = await link.auth.getSession(); const agora = sessaoGuardada(), mudou = (agora && agora.user.id) !== (guardada && guardada.user.id);      // outra aba entrou enquanto o link era conferido: vale ela
        if (data && data.session && !mudou) abre(data.session); else define(agora);
      }
      g.addEventListener('online', () => { baixar(); });
      g.addEventListener('hashchange', () => { if (Date.now() - Math.max(vistaEm, ultima) > 5000) espia(); });
      // Saiu, entrou ou trocou de conta em outra aba: esta acompanha. O que não subiu fica guardado, como em sair().
      const acompanha = () => { const s = sessaoGuardada(); if ((s ? s.user.id : null) === uid) { if (s) sess = s; return; } define(s); emite('auth'); };
      g.addEventListener('pageshow', e => { if (e.persisted) acompanha(); });      // página que o navegador guardou inteira: ela não ouviu o que as outras abas fizeram
      g.addEventListener('storage', e => { if (e.key === kLogin()) return acompanha(); if (uid && e.key === kV() && junta()) { estado.rejeitados = conta(); emite('dados'); } });      // outra aba gravou: a tela acompanha
    } else { modo = 'local'; uid = 'local'; estado.sinc = 'local'; estado.baixou = true; carregaLocal(); }
    return modo;
  }
  // A sessão que o Supabase guarda neste aparelho, lida direto da chave padrão da biblioteca (sb-<projeto>-auth-token).
  const kLogin = () => 'sb-' + new URL(cfgN.url).hostname.split('.')[0] + '-auth-token';
  const sessaoGuardada = () => { try { const s = ls.get(kLogin()); return s && s.refresh_token && s.user && s.user.id ? s : null; } catch (e) { return null; } };
  // Cada conta aberta tem o próprio cliente do Supabase, e ele morre na troca. O app só troca de conta em abre(), sair() e acompanhando outra aba, nunca por uma resposta que chegou:
  // a biblioteca grava a sessão sozinha quando responde (senha nova, renovação, saída), e uma resposta atrasada punha a conta anterior de volta.
  // A gaveta é o que ela enxerga como memória do aparelho: só lê, renova ou apaga a sessão da própria conta, e só enquanto o cliente vive.
  function clienteDa(dono) {
    const c = {vivo: true}, K = kLogin(), chaveDela = K + ':' + dono, outras = {}, minha = () => { const s = c.vivo ? sessaoGuardada() : null; return !!s && s.user.id === dono; };
    const gaveta = {
      getItem: k => k !== chaveDela ? (k in outras ? outras[k] : null) : minha() ? localStorage.getItem(K) : null,
      setItem: (k, v) => { if (k !== chaveDela) { outras[k] = v; return; } let s = null; try { s = JSON.parse(v); } catch (e) { return; } if (s && s.user && s.user.id === dono && minha()) localStorage.setItem(K, v); },
      removeItem: k => { if (k !== chaveDela) delete outras[k]; else if (minha()) localStorage.removeItem(K); }
    };
    c.sb = g.supabase.createClient(cfgN.url, cfgN.chave, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: chaveDela, storage: gaveta}});
    // Sem rede a biblioteca avisa "sem sessão" sem ter apagado nada: só SIGNED_OUT com a sessão apagada (o servidor recusou o token) derruba o login.
    c.sb.auth.onAuthStateChange((ev, s) => { if (!c.vivo) return; if (s) { if (s.user && s.user.id === dono) sess = s; } else if (ev === 'SIGNED_OUT' && !minha()) { define(null); avisaAntiga(); emite('auth'); } });
    c.morre = () => { c.vivo = false; try { const p = c.sb.auth.dispose && c.sb.auth.dispose(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* já não vale nada */ } };
    return c;
  }
  // Cliente de um pedido só, que não guarda nada no aparelho: entrar, criar conta, link do e-mail.
  let avulsos = 0; const avulso = o => g.supabase.createClient(cfgN.url, cfgN.chave, {auth: Object.assign({persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'ps2-avulso-' + ++avulsos}, o)});
  // O único lugar que põe uma conta no aparelho.
  function abre(s) { if (!ls.set(kLogin(), s)) throw new Error('A memória deste aparelho encheu. Libere espaço e entre de novo.'); define(s); avisaAntiga(); }
  // A aba que ficou numa versão anterior do app só percebe a troca de conta pelo canal da biblioteca, que lá tem o nome da chave do login. Sem este recado ela continuava na conta que saiu, e o que se anotava nela ia para a outra. Vai o que está guardado no aparelho, não o que esta aba acha: assim o último recado é sempre o certo.
  function avisaAntiga() { try { const s = sessaoGuardada(), c = new g.BroadcastChannel(kLogin()); c.postMessage({event: s ? 'SIGNED_IN' : 'SIGNED_OUT', session: s || null}); c.close(); } catch (e) { /* navegador sem canal */ } }
  let cliente = null;
  function define(s) { sess = s || null; const novo = sess ? sess.user.id : null; if (novo !== uid) { guardaTudo(); vez++; diferenca = insistiu = null; clearTimeout(tC); tC = null; clearTimeout(tB); descida = null; ultima = 0; uid = novo; if (cliente) cliente.morre(); cliente = uid ? clienteDa(uid) : null; sb = cliente && cliente.sb; if (uid) carregaLocal(); else { C = {}; P = {}; memo = {}; } estado.baixou = false; estado.erro = null; estado.rejeitados = conta(); } }
  const ENTRADA_ERRADA = 'E-mail ou senha incorretos.';
  const msgAuth = e => { const m = (e && e.message) || ''; if (/invalid login/i.test(m)) return ENTRADA_ERRADA; if (/cadastro fechado|database error saving new user/i.test(m)) return 'Cadastro fechado. Peça um convite ao dono do app.'; if (/already registered|already been registered/i.test(m)) return 'Este e-mail já tem conta. Use Entrar.'; if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'A senha precisa de pelo menos 6 caracteres.'; if (/not confirmed/i.test(m)) return 'Confirme o e-mail pelo link que você recebeu e entre de novo.'; if (/not authorized/i.test(m)) return 'Este app não envia e-mail para a sua conta. Peça uma senha nova ao dono do app.'; if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere um pouco e tente de novo.'; if (/different from the old/i.test(m)) return 'A senha nova precisa ser diferente da atual.'; if (ehRede(e)) return 'Sem conexão. Tente de novo.'; return m || 'Não foi possível concluir.'; };
  // Só vale a última tentativa: a resposta de uma entrada anterior, ou de antes de outra aba entrar, não abre conta nenhuma.
  let tentativa = 0;
  async function entraCom(pede) {
    const eu = ++tentativa, v = vez, {data, error} = await pede(avulso().auth); if (eu !== tentativa || v !== vez) return true;
    if (error) throw new Error(msgAuth(error)); if (!data || !data.session) return false;
    abre(data.session); emite('auth'); return true;
  }
  async function entrar(email, senha) { await entraCom(a => a.signInWithPassword({email, password: senha})); }
  // O servidor aceita o cadastro de um e-mail que já tem conta sem avisar: quem conta é a entrada recusada logo depois.
  async function criarConta(email, senha) {
    if (await entraCom(a => a.signUp({email, password: senha}))) return;
    try { await entrar(email, senha); } catch (e) { throw e.message === ENTRADA_ERRADA ? new Error('Não deu para criar a conta. Se você já tem conta, use Entrar com a sua senha ou Esqueci a senha.') : e; }
  }
  async function recuperar(email) { const {error} = await avulso().auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname}); if (error) throw new Error(msgAuth(error)); }
  // Pedido feito com a conta aberta: se ela mudou na espera, a resposta não é de quem está na tela.
  async function comConta(pede) {
    if (modo !== 'nuvem' || !sb || !sess) throw new Error('Disponível só com a conta conectada.');
    const v = vez, r = await pede(sb); if (v !== vez) throw new Error('A conta mudou neste aparelho.'); return r;
  }
  async function novaSenha(senha) { const {error} = await comConta(c => c.auth.updateUser({password: senha})); if (error) throw new Error(msgAuth(error)); }
  async function rpc(nome, args) {
    const {data, error} = await comConta(c => c.rpc(nome, args || {}));
    // firme: o banco respondeu que não, e repetir dá no mesmo. Sem isso (sem rede, banco fora do ar por um instante) ninguém deve apagar o que o aparelho lembra.
    if (error) throw Object.assign(new Error(ehRede(error) ? 'Sem conexão. Tente de novo.' : error.message || 'Não foi possível concluir.'), {firme: !!error.code && !passageiro(error)});
    return data;
  }
  // A conta dona cria a conta de outra pessoa sem sair da própria: libera o e-mail e cadastra por um
  // cliente à parte, que não guarda sessão neste aparelho. Nenhum e-mail é enviado.
  async function criarContaPara(email, senha) {
    await rpc('fn_convidar', {p_email: email});
    const outro = avulso();
    const {data, error} = await outro.auth.signUp({email, password: senha});
    if (error) throw new Error(msgAuth(error));
    if (data && data.session) { try { await outro.auth.signOut(); } catch (e) { /* a sessão provisória expira sozinha */ } }
  }
  const despedidas = [];      // o que precisa acontecer ainda com a conta aberta (ex.: desligar os avisos deste aparelho); no máximo 4 s
  // Sai mesmo sem internet ou com erro no serviço de contas. O que não subiu fica guardado neste aparelho e sobe quando a mesma conta entrar de novo.
  async function sair() {
    clearTimeout(tE); guardaTudo(); const v = vez;
    const semRede = !!g.navigator && g.navigator.onLine === false, limite = ms => new Promise(ok => setTimeout(ok, semRede ? 300 : ms));
    await Promise.race([Promise.allSettled(despedidas.map(f => f())), limite(4000)]);
    if (!sb || v !== vez) return;
    if (!semRede) await Promise.race([sb.auth.signOut({scope: 'local'}).catch(() => {}), limite(5000)]);      // só este aparelho: os outros continuam na conta
    if (v !== vez) return;      // o aviso da biblioteca, ou outra aba, já fechou esta conta
    try { const s = sessaoGuardada(), k = kLogin(); if (!s || s.user.id === uid) [k, k + '-user', k + '-code-verifier'].forEach(x => localStorage.removeItem(x)); } catch (e) { /* segue */ }
    define(null); avisaAntiga(); emite('auth');
  }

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
  const K_LOCAL = 'ps2:c:local', K_COPIA = K_LOCAL + ':importado';      // K_COPIA: cópia que versões anteriores deixavam depois de trazer os dados
  const localGuardado = () => { const o = guardadoDe('local'); return o && (o.tb_perfil || []).length ? o : null; };
  function resumoLocal() {
    if (modo !== 'nuvem' || !uid) return null;
    const o = localGuardado(); if (!o) return null;
    return {series: (o.tb_serie || []).filter(r => r.concluida_em).length, sessoes: (o.tb_sessao || []).length, medicoes: (o.tb_medicao || []).length, refeicoes: (o.tb_refeicao || []).length};
  }
  function importarLocal() {
    const o = localGuardado(); if (modo !== 'nuvem' || !uid || !o) return 0;
    const lotes = ORDEM.map(t => [t, (o[t] || []).map(r => Object.assign({}, r, {usuario_id: uid}))]).filter(l => l[1].length), chaves = [K_LOCAL, 'ps2:z:local', 'ps2:p:local'], tira = () => chaves.forEach(tiraChave);
    if (gravaLote(lotes)) tira();
    else {      // não cabe com a cópia do lado: ela sai, e volta se mesmo assim não couber
      const antes = chaves.map(k => localStorage.getItem(k)); tira();
      if (!gravaLote(lotes)) { chaves.forEach((k, i) => { if (antes[i] != null) localStorage.setItem(k, antes[i]); }); emite('cheio'); return 0; }
    }
    return lotes.reduce((n, l) => n + l[1].length, 0);
  }

  // Em segundo plano o navegador congela os temporizadores e pode encerrar o app: ao sair de vista grava na hora e tenta enviar; ao voltar, retoma a fila.
  // Ao voltar também baixa: outro aparelho pode ter mudado o treino ou o plano. No mínimo 10 s entre uma descida e outra.
  function aoMudarVista(ev) {
    const oculto = (ev && ev.type === 'pagehide') || g.document.visibilityState === 'hidden';
    if (oculto) guardaTudo();
    if (modo !== 'nuvem' || !sess) return;
    if (pendentes()) enviar();
    if (oculto) clearTimeout(tB); else { const falta = ultima + 1e4 - Date.now(); if (falta <= 0) baixar(); else { clearTimeout(tB); tB = setTimeout(baixar, falta); } }
  }
  if (g.addEventListener && g.document) { g.addEventListener('pagehide', aoMudarVista); g.document.addEventListener('visibilitychange', aoMudarVista); g.addEventListener('focus', aoMudarVista); }

  g.N = {U, TAB, ORDEM, linhas, por, idx, de, pref, com, grava, gravaLote, apaga, apagaArvore, pendentes, recusados, descarta, iniciar, baixar, baixarNova, baixarTudo, enviar, entrar, criarConta, criarContaPara, recuperar, novaSenha, sair, rpc, tem, semear, resumoLocal, importarLocal,
    ouvir: f => ouvintes.push(f), antesDeSair: f => despedidas.push(f), get modo() { return modo; }, get emprestado() { return emprestado; }, get uid() { return uid; }, get logado() { return modo === 'local' || !!sess; }, get email() { return sess ? sess.user.email : null; }, estado,
    _teste: {zera: () => { C = {}; ORDEM.concat(DOM).forEach(t => { C[t] = {}; }); DOM.forEach(t => S.DOMINIOS[t].forEach(r => { C[t][r[pkDom(t)]] = r; })); P = {}; sinc = null; duvidou = false; semFuncaoEm = 0; ameaca = null; memo = {}; sujaC.clear(); sujaP.clear(); mexidas.clear(); levadas.clear(); faltaC.clear(); aviso = false; uid = 'local'; modo = 'local'; meus.clear(); visto = leV().id; }}};
})(typeof window !== 'undefined' ? window : globalThis);
