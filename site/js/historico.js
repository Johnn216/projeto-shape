// Histórico: lista de treinos feitos, calendário do mês e do ano, sequência de semanas, relatório do mês e retrospectiva.
// Entra no app como as outras telas: HT.tela(), HT.acao(nome, botão), HT.enviar(ev) e HT.atalho() (a linha que leva até aqui).
// Nenhum total fica guardado: tudo é contado de novo a cada desenho, então corrigir um treino antigo já muda os números.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, {esc, num, kg, fmtData, addDias, hoje, segundaDe, toNum, soma} = U;
  // Carga e volume são guardados e somados em quilos; só o que aparece e o que se digita usa a unidade da conta.
  const C = () => g.CALC, un = () => g.AJ && g.AJ.treino && g.AJ.treino.ler().unidade === 'lb' ? 'lb' : 'kg';
  const A = () => g.__app, $ = s => document.querySelector(s);
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const PAGINA = 20, SEMANAS = 12;
  const SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const pl = (n, um, varios) => num(n, n % 1 ? 1 : 0) + ' ' + (n === 1 ? um : varios);
  const maiusc = s => s.charAt(0).toUpperCase() + s.slice(1), min = (a, b) => a < b ? a : b;

  // ---------- períodos ----------
  const ultimoDia = ym => U.iso(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0));
  const somaMes = (ym, n) => U.iso(new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)).slice(0, 7);
  const nomeMes = ym => MESES[+ym.slice(5, 7) - 1];
  // Mês ou ano em andamento se compara com o mesmo trecho do anterior: 12 dias de março contra 12 dias de fevereiro.
  function periodo(chave, h) {
    h = h || hoje(); const ehAno = chave.length === 4, de = ehAno ? chave + '-01-01' : chave + '-01', fim = ehAno ? chave + '-12-31' : ultimoDia(chave), parcial = h >= de && h < fim;
    const antes = ehAno ? String(+chave - 1) : somaMes(chave, -1), aDe = ehAno ? antes + '-01-01' : antes + '-01', aMes = ehAno ? antes + '-' + (parcial ? h.slice(5, 7) : '12') : antes, aFim = ultimoDia(aMes);
    return {chave, de, ate: parcial ? h : fim, parcial, antes: {chave: antes, de: aDe, ate: parcial ? min(aMes + '-' + h.slice(8), aFim) : aFim}};
  }

  // ---------- leitura ----------
  const nomeTreino = s => s.nome || (N.por('tb_treino', s.treino_id) || {}).nome || 'Treino livre';
  const nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício';
  // Série por tempo ou distância não tem repetições (contrato da frente Banco). Peso de ajuda alivia o corpo: não é carga levantada.
  const feita = x => T.feita(x) || (!!x.concluida_em && (x.tempo_segundos > 0 || x.distancia_m > 0));
  const comAjuda = exId => (N.por('tb_exercicio', exId) || {}).tipo_registro_id === 'corpo_ajuda';
  const volumeDe = e => comAjuda(e.se.exercicio_id) ? 0 : soma(e.series.map(x => (+x.carga_kg || 0) * (x.repeticoes || 0)));
  const minutosDe = s => { const m = s.iniciada_em && s.concluida_em ? Math.round(((Date.parse(s.concluida_em) - Date.parse(s.iniciada_em)) / 1000 - (s.pausa_segundos || 0)) / 60) : 0; return m > 0 && m < 300 ? m : null; };
  // Treinos com pelo menos uma série feita, do mais antigo para o mais novo.
  function feitos() {
    return N.linhas('tb_sessao').map(s => {
      const exs = T.exDaSessao(s.sessao_id).map(se => ({se, series: T.seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && T.deTrabalho(x))})).filter(e => e.series.length);
      if (!exs.length) return null;
      return {s, id: s.sessao_id, data: s.data_sessao, exs, series: soma(exs.map(e => T.contaSeries(e.series))), volume: soma(exs.map(volumeDe)), minutos: minutosDe(s)};
    }).filter(Boolean).sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : (a.s.iniciada_em || '') < (b.s.iniciada_em || '') ? -1 : 1);
  }
  // Recordes batidos em cada treino. A regra é da frente Classificação (CL.recordesBatidos); sem ela, vale a do resumo do treino:
  // melhor força estimada do exercício acima de todas as anteriores. A primeira vez de um exercício não é recorde.
  function recordes(lista) {
    if (g.CL && typeof g.CL.recordesBatidos === 'function') return g.CL.recordesBatidos();
    const topo = {}, out = [];
    lista.forEach(t => { const por = {};
      t.exs.forEach(e => { const id = e.se.exercicio_id; por[id] = (por[id] || []).concat(comAjuda(id) ? [] : e.series.filter(x => x.carga_kg > 0 && x.repeticoes > 0)); });
      Object.keys(por).forEach(id => { if (!por[id].length) return; const b = T.melhor(por[id]), v = T.e1rm(b);
        if (topo[id] != null && v > topo[id] + 0.01) out.push({data: t.data, sessao_id: t.id, exercicio_id: id, tipo: 'forca', texto: C().txtUn(b.carga_kg, un()) + ' × ' + b.repeticoes});
        topo[id] = Math.max(topo[id] || 0, v); }); });
    return out;
  }
  const coleta = () => { const lista = feitos(); return {lista, recs: recordes(lista)}; };

  // ---------- contas ----------
  // Semana com algum dia de pausa, sem treino, não soma nem quebra a sequência.
  const parada = s => T.diasDePausa(s, addDias(s, 6)) > 0;
  // Para a sequência, vale o dia de treino e o dia com 20 minutos ou mais de luta, corrida ou esporte.
  const comAtividade = (datas, de, ate) => datas.concat(Array.from(T.diasAtivos(de || '0000', ate || '9999')));
  function maiorSequencia(datas) {
    const segs = Array.from(new Set(datas.map(segundaDe))).sort(); let maior = 0, n = 0;
    segs.forEach((s, i) => { let a = i && addDias(segs[i - 1], 7); while (a && a < s && parada(a)) a = addDias(a, 7); n = a === s ? n + 1 : 1; maior = Math.max(maior, n); });
    return maior;
  }
  // Conta a semana (segunda a domingo) com pelo menos um treino. A semana atual ainda pode ser treinada: vazia, ela não quebra a conta.
  function sequencia(datas, h) {
    const segs = new Set(datas.map(segundaDe)), esta = segundaDe(h || hoje()), treinouEsta = segs.has(esta);
    let atual = 0, s = treinouEsta ? esta : addDias(esta, -7); while (segs.has(s) || parada(s)) { if (segs.has(s)) atual++; s = addDias(s, -7); }
    return {atual, treinouEsta, maior: maiorSequencia(datas)};
  }
  function resumo(c, de, ate) {
    const ts = c.lista.filter(t => t.data >= de && t.data <= ate), mus = {};
    ts.forEach(t => t.exs.forEach(e => T.musculos(e.se.exercicio_id).forEach(m => { mus[m.grupo_muscular_id] = (mus[m.grupo_muscular_id] || 0) + T.contaSeries(e.series) * m.fator_volume; })));
    return {treinos: ts.length, dias: new Set(ts.map(t => t.data)).size, series: soma(ts.map(t => t.series)), volume: soma(ts.map(t => t.volume)), minutos: soma(ts.map(t => t.minutos || 0)),
      recordes: c.recs.filter(r => r.data >= de && r.data <= ate), musculos: mus, maiorSequencia: maiorSequencia(comAtividade(ts.map(t => t.data), de, ate))};
  }
  const compara = (c, chave, h) => { const p = periodo(chave, h); return {p, atual: resumo(c, p.de, p.ate), antes: resumo(c, p.antes.de, p.antes.ate)}; };
  const mes = (ym, h) => compara(coleta(), ym, h);
  function meses(c, ano) { return MESES.map((nome, i) => { const ym = ano + '-' + U.pad(i + 1), r = resumo(c, ym + '-01', ultimoDia(ym)); return {ym, nome, treinos: r.treinos, volume: r.volume}; }); }
  function retrospectiva(ano, h, c) {
    c = c || coleta(); const o = compara(c, String(ano), h), ms = meses(c, String(ano)), melhor = ms.reduce((a, m) => m.treinos > a.treinos || (m.treinos === a.treinos && m.volume > a.volume) ? m : a);
    return Object.assign(o, {meses: ms, melhorMes: melhor.treinos ? melhor : null});
  }

  // ---------- copiar e excluir ----------
  // O treino do plano atual que corresponde ao da sessão. Mudar o plano cria treinos novos, então o de antes é achado pelo nome.
  function noPlano(s) { const ts = T.treinos(), n = nomeTreino(s).trim().toLowerCase(); return ts.find(t => t.treino_id === s.treino_id) || ts.find(t => t.nome.trim().toLowerCase() === n) || null; }
  // A frente Registro pode expor TR.abreSessao(id), que abre qualquer treino feito: de plano antigo, sem rotina ou o segundo do dia.
  // Sem ela, a tela de treino só mostra os treinos do plano atual, um de cada por dia, e as funções abaixo respeitam isso.
  const abreQualquer = () => !!g.TR && typeof g.TR.abreSessao === 'function';
  const temFeita = sid => T.exDaSessao(sid).some(se => T.seriesDe(se.sessao_exercicio_id).some(feita));
  // Deixa o treino pronto para hoje, com os mesmos exercícios e valores, tudo por marcar.
  function copiar(sid, tid) {
    const s = N.por('tb_sessao', sid), h = hoje(), livre = abreQualquer(); if (!s || s.data_sessao === h) return {erro: 'Este treino já é de hoje.'};
    const alvo = tid ? N.por('tb_treino', tid) : noPlano(s); if (!alvo && !livre) return {escolher: true};
    const doDia = alvo ? T.sessoesDoDia(h).filter(x => x.treino_id === alvo.treino_id) : [], usada = x => !!x.concluida_em || temFeita(x.sessao_id);
    let nova = doDia.find(x => !usada(x)) || null;
    if (!nova && doDia.length && !livre) return {ja: true, treino_id: alvo.treino_id, sessao_id: doDia[0].sessao_id, erro: 'Você já tem ' + alvo.nome + ' registrado hoje.'};
    if (nova) T.exDaSessao(nova.sessao_id).forEach(apagaExercicio);
    else nova = N.grava('tb_sessao', Object.assign({sessao_id: U.uuid(), treino_id: alvo ? alvo.treino_id : null, data_sessao: h, iniciada_em: null, concluida_em: null, esforco_percebido: null, observacao: null, criado_em: U.agora()}, alvo ? {} : {nome: nomeTreino(s).slice(0, 60)}));
    // Campos novos do banco só vão quando têm valor: assim a cópia continua entrando num banco que ainda não os conhece.
    const extras = (o, campos) => { const r = {}; campos.forEach(c => { if (o[c] != null) r[c] = o[c]; }); return r; };
    const livres = alvo ? T.prescricao(alvo.treino_id).slice() : []; let ordem = 0;
    T.exDaSessao(sid).forEach(se => { const ss = T.seriesDe(se.sessao_exercicio_id).filter(feita); if (!ss.length) return;
      const i = livres.findIndex(te => te.exercicio_id === se.exercicio_id), te = i >= 0 ? livres.splice(i, 1)[0] : null, seid = U.uuid();
      N.grava('tb_sessao_exercicio', Object.assign({sessao_exercicio_id: seid, sessao_id: nova.sessao_id, exercicio_id: se.exercicio_id, treino_exercicio_id: te ? te.treino_exercicio_id : null, ordem: ++ordem}, extras(se, ['grupo_superserie'])));
      ss.forEach((x, k) => N.grava('tb_serie', Object.assign({serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: k + 1, tipo_serie_id: x.tipo_serie_id, carga_kg: x.carga_kg, repeticoes: x.repeticoes, rir: null, concluida_em: null}, extras(x, ['tempo_segundos', 'distancia_m'])))); });
    return {ok: true, treino_id: nova.treino_id, sessao_id: nova.sessao_id, nome: nomeTreino(nova)};
  }
  function apagaExercicio(se) { T.seriesDe(se.sessao_exercicio_id).forEach(x => N.apaga('tb_serie', x)); N.apaga('tb_sessao_exercicio', se); }
  function excluir(sid) {
    const s = N.por('tb_sessao', sid); if (!s) return false;
    if (N.apagaArvore) N.apagaArvore('tb_sessao', s); else { T.exDaSessao(sid).forEach(apagaExercicio); N.apaga('tb_sessao', s); }
    if (g.RT) g.RT.tiraVariacoes();
    return true;
  }

  // ---------- estado da tela ----------
  const est = () => { const u = A().E.ui; return u.ht || (u.ht = {aba: 'treinos', mes: hoje().slice(0, 7), ano: hoje().slice(0, 4), dia: null, aberto: null, lim: PAGINA, conf: null, edita: null, copia: null}); };
  const solta = u => { u.conf = null; u.edita = null; u.copia = null; };
  const cabeNoTreino = s => abreQualquer() || T.treinos().some(t => t.treino_id === s.treino_id) && T.sessaoDe(s.treino_id, s.data_sessao) === s;
  function abreNoTreino(d, tid, sid) { if (abreQualquer()) return void g.TR.abreSessao(sid);
    Object.assign(A().E.ui, {dataTreino: d === hoje() ? null : d, treinoSel: tid, trAberto: null, trSerie: null, trRasc: {}, trExtra: false, trEscolha: false, fim: false, confirma: null}); location.hash = 'treino'; }

  // ---------- pedaços ----------
  const volTxt = v => un() === 'kg' && v >= 10000 ? num(v / 1000, 1) + '\u00a0t' : C().txtVolume(v, un()).replace(' ', '\u00a0');
  const durTxt = m => m >= 60 ? Math.floor(m / 60) + '\u00a0h' + (m % 60 ? '\u00a0' + U.pad(m % 60) : '') : m + '\u00a0min';
  const tempoTxt = s => s >= 60 ? U.seg2(s) + ' min' : s + ' s', distTxt = m => m >= 1000 ? num(m / 1000, 2) + ' km' : kg(m) + ' m';
  const serieTxt = (x, exId) => { const c = +x.carga_kg > 0 ? C().txt(x.carga_kg, un()) : null, tipo = {falha: ' (falha)', drop: ' (drop)'}[x.tipo_serie_id] || '';
    const mede = [x.distancia_m > 0 ? distTxt(+x.distancia_m) : null, x.tempo_segundos > 0 ? tempoTxt(x.tempo_segundos) : null].filter(Boolean).join(' em ');
    return (x.repeticoes > 0 ? (c == null ? x.repeticoes + ' reps' : comAjuda(exId) ? x.repeticoes + ' com ' + c + ' ' + un() + ' de ajuda' : c + '×' + x.repeticoes) : (c == null ? '' : c + ' ' + un() + ', ') + mede) + tipo; };
  const cor = s => 't-' + A().corDe(N.por('tb_treino', s.treino_id));
  const quando = d => U.DIAS3[U.diaSemana(d)] + ', ' + fmtData(d);
  const linhaResumo = t => [quando(t.data), pl(t.series, 'série', 'séries'), t.volume ? volTxt(t.volume) : null, t.minutos ? durTxt(t.minutos) : null].filter(Boolean).join(' · ');
  const selos = (t, recs) => (t.s.concluida_em ? '' : '<span class="pill">Não concluído</span>') + (recs.length ? `<span class="pill good">${pl(recs.length, 'recorde', 'recordes')}</span>` : '');
  // Campos que cada série tem: carga, repetições, tempo e distância. Só aparece o que ela já registra.
  const CAMPOS = [['carga_kg', 'kg', 'Carga', 0, 1000, x => x.carga_kg != null], ['repeticoes', 'reps', 'Repetições', 1, 200, x => x.repeticoes > 0], ['tempo_segundos', 's', 'Segundos', 1, 86400, x => x.tempo_segundos > 0], ['distancia_m', 'm', 'Metros', 0.1, 500000, x => x.distancia_m > 0]];
  const rotulo = c => c[0] === 'carga_kg' ? un() : c[1], valorDe = (x, c) => c[0] === 'carga_kg' ? C().txt(x.carga_kg, un()) : String(+x[c[0]]).replace('.', ',');
  // Carga sem mudança no texto volta igual à guardada: abrir e salvar em libras não mexe nos quilos.
  const leCampo = (texto, x, c) => { if (c[0] === 'carga_kg') return C().leCarga(texto, un(), +x.carga_kg); const v = toNum(texto); return v != null && c[0] !== 'distancia_m' ? Math.round(v) : v; };
  const faixa = c => c[0] === 'carga_kg' ? '0 a ' + num(Math.floor(C().deKg(c[4], un())), 0) + ' ' + un() : kg(c[3]) + ' a ' + num(c[4], 0);
  function formCorrige(t) {
    return `<form class="ht-ed" data-form="ht-corrige" data-s="${esc(t.id)}">${t.exs.map(e => `<fieldset><legend>${esc(nomeEx(e.se.exercicio_id))}</legend>${e.series.map((x, j) => `<div class="ht-se"><span>${j + 1}</span>${CAMPOS.filter(c => c[5](x)).map(c => `<label><input type="text" inputmode="${c[0] === 'repeticoes' || c[0] === 'tempo_segundos' ? 'numeric' : 'decimal'}" autocomplete="off" data-serie="${esc(x.serie_id)}" data-c="${c[0]}" value="${esc(valorDe(x, c))}" aria-label="${c[2]} da série ${j + 1}"> ${rotulo(c)}</label>`).join('')}</div>`).join('')}</fieldset>`).join('')}
      <div class="acoes"><button type="submit" class="btn sm pri">Salvar correção</button><button type="button" class="btn sm" data-a="ht-solta">Cancelar</button></div></form>`;
  }
  function detalhe(t, recs) {
    const u = est(), s = t.s, daqui = id => recs.filter(r => r.exercicio_id === id);
    if (u.edita === t.id) return `<div class="ht-det">${formCorrige(t)}</div>`;
    const nota = [s.esforco_percebido ? 'Esforço ' + s.esforco_percebido + ' de 10' : '', s.observacao || ''].filter(Boolean).join(' · ');
    return `<div class="ht-det">${g.MC ? g.MC.cartaoSessao(t.id) : ''}<ul class="ht-exs">${t.exs.map(e => { const rs = daqui(e.se.exercicio_id); return `<li><b>${g.EX ? g.EX.link(e.se.exercicio_id) : esc(nomeEx(e.se.exercicio_id))}</b><span>${e.series.map(x => esc(serieTxt(x, e.se.exercicio_id))).join(' · ')}</span>${e.se.observacao ? `<span>${esc(e.se.observacao)}</span>` : ''}${rs.length ? `<span class="ht-rec">Recorde: ${rs.map(r => esc(r.texto)).join(', ')}</span>` : ''}</li>`; }).join('')}</ul>
      ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
      ${u.copia === t.id ? `<div class="ht-esc" role="group" aria-label="Treino que recebe a cópia"><p>Este treino não está no plano atual. Em qual treino dele a cópia entra hoje?</p><div class="acoes">${T.treinos().map(x => `<button type="button" class="btn sm" data-a="ht-copiar" data-s="${esc(t.id)}" data-t="${esc(x.treino_id)}">${esc(x.nome)}</button>`).join('')}<button type="button" class="btn sm" data-a="ht-solta">Cancelar</button></div></div>`
        : `<div class="acoes">${t.data === hoje() ? '' : `<button type="button" class="btn sm" data-a="ht-copiar" data-s="${esc(t.id)}">Copiar para hoje</button>`}<button type="button" class="btn sm" data-a="ht-editar" data-s="${esc(t.id)}">Editar</button>${g.PT ? g.PT.botaoSessao(t.id) : ''}<button type="button" class="btn sm perigo" data-a="ht-excluir" data-s="${esc(t.id)}">${u.conf === t.id ? 'Toque de novo para excluir' : 'Excluir'}</button></div>`}</div>`;
  }
  const recsDe = c => { const m = new Map(); c.recs.forEach(r => { if (!m.has(r.sessao_id)) m.set(r.sessao_id, []); m.get(r.sessao_id).push(r); }); return id => m.get(id) || []; };
  function dif(a, b, pct) {
    if (a === b) return '<small class="ht-d">igual</small>';
    const d = a - b, v = pct ? (b ? num(Math.abs(d) / b * 100, 0) + '%' : null) : num(Math.abs(d), 0);
    return `<small class="ht-d${d > 0 ? ' sobe' : ''}">${v == null ? '' : (d > 0 ? '+' : '−') + v + ' · '}antes ${pct ? volTxt(b) : num(b, 0)}</small>`;
  }
  const stat = (v, rot, d) => `<div class="stat"><b>${v}</b><span>${rot}</span>${d || ''}</div>`;
  const navega = (tipo, titulo, antes, depois) => `<div class="ht-nav"><button type="button" class="ht-b" data-a="ht-${tipo}" data-n="-1" aria-label="${tipo === 'mes' ? 'Mês' : 'Ano'} anterior"${antes ? '' : ' disabled'}>${SETA}</button><h2 aria-live="polite">${titulo}</h2><button type="button" class="ht-b ht-dir" data-a="ht-${tipo}" data-n="1" aria-label="${tipo === 'mes' ? 'Próximo mês' : 'Próximo ano'}"${depois ? '' : ' disabled'}>${SETA}</button></div>`;
  // Os dias do mês em grade de segunda a domingo. dia(d, treinos do dia) devolve o HTML de cada um.
  function grade(ym, porDia, dia) {
    const n = +ultimoDia(ym).slice(8), pula = (U.diaSemana(ym + '-01') + 6) % 7;
    return '<i></i>'.repeat(pula) + Array.from({length: n}, (_, i) => { const d = ym + '-' + U.pad(i + 1); return dia(d, porDia.get(d) || []); }).join('');
  }
  const agrupaDia = lista => { const m = new Map(); lista.forEach(t => { if (!m.has(t.data)) m.set(t.data, []); m.get(t.data).push(t); }); return m; };
  const rotuloDia = (d, ts) => +d.slice(8) + ' de ' + nomeMes(d) + ': ' + ts.map(t => nomeTreino(t.s)).join(' e ') + '. Abrir';

  // ---------- as três vistas ----------
  function cartaoSequencia(c) {
    const h = hoje(), datas = comAtividade(c.lista.map(t => t.data)), q = sequencia(datas, h), esta = segundaDe(h), dias = {}; new Set(datas).forEach(d => { const s = segundaDe(d); dias[s] = (dias[s] || 0) + 1; });
    const sems = Array.from({length: SEMANAS}, (_, i) => { const s = addDias(esta, -7 * (SEMANAS - 1 - i)); return {s, n: dias[s] || 0}; });
    const ativo = datas.length > c.lista.length, frase = T.pausa(h) ? 'Você está em pausa: a sequência espera a sua volta.' : q.treinouEsta ? 'Esta semana já conta.' : q.atual ? 'Treine até domingo para chegar a ' + (q.atual + 1) + '.' : 'Um treino nesta semana começa uma sequência nova.';
    return `<section class="card ht-seq"><div class="cab"><div class="val"><span class="big">${q.atual}</span><span class="un">${q.atual === 1 ? 'semana seguida' : 'semanas seguidas'}</span></div><span class="nota">maior: ${pl(q.maior, 'semana', 'semanas')}</span></div>
      <div class="ht-sems" role="img" aria-label="${ativo ? 'Dias ativos' : 'Dias treinados'} nas últimas ${SEMANAS} semanas: ${sems.map(x => x.n).join(', ')}">${sems.map(x => `<span class="${x.n ? 'ok' : ''}${x.s === esta ? ' at' : ''}">${x.n || ''}</span>`).join('')}</div>
      <p class="nota">${frase} Os números são os dias ${ativo ? 'com treino, luta, corrida ou esporte' : 'treinados'} em cada uma das últimas ${SEMANAS} semanas.</p></section>`;
  }
  function vTreinos(c) {
    const u = est(), de = recsDe(c), todos = c.lista.slice().reverse(), vis = todos.slice(0, u.lim), grupos = []; let g0 = null;
    vis.forEach(t => { const ym = t.data.slice(0, 7); if (!g0 || g0.ym !== ym) grupos.push(g0 = {ym, ts: []}); g0.ts.push(t); });
    const falta = todos.length - vis.length;
    return `<div class="col ht">${topo(u)}${cartaoSequencia(c)}${grupos.map(x => { const n = todos.filter(t => t.data.slice(0, 7) === x.ym).length;
      return `<section class="card ht-lista"><div class="cab"><h2>${maiusc(nomeMes(x.ym))} ${x.ym.slice(0, 4)}</h2><button type="button" class="ht-lk" data-a="ht-ver-mes" data-m="${x.ym}" aria-label="Ver o relatório de ${nomeMes(x.ym)}">${pl(n, 'treino', 'treinos')}</button></div><ul>${x.ts.map(t => { const on = u.aberto === t.id;
        return `<li data-sessao="${esc(t.id)}"><button type="button" class="ht-l" data-a="ht-abrir" data-s="${esc(t.id)}" aria-expanded="${on}"><i class="ht-an ${cor(t.s)}"></i><span class="g"><b>${esc(nomeTreino(t.s))}</b><small>${linhaResumo(t)}</small></span>${selos(t, de(t.id))}<span class="ht-s">${SETA}</span></button>${on ? detalhe(t, de(t.id)) : ''}</li>`; }).join('')}</ul></section>`; }).join('')}
      ${falta > 0 ? `<button type="button" class="btn" data-a="ht-mais">Mostrar mais ${Math.min(PAGINA, falta)} de ${falta}</button>` : ''}</div>`;
  }
  function cartaoMusculos(o, rotAntes, itens) {
    const gs = N.linhas('tb_grupo_muscular').slice().sort((a, b) => a.ordem - b.ordem).map(m => ({nome: m.nome, a: o.atual.musculos[m.grupo_muscular_id] || 0, b: o.antes.musculos[m.grupo_muscular_id] || 0})).filter(x => x.a || x.b), mx = Math.max.apply(null, gs.map(x => Math.max(x.a, x.b)).concat(1)), q = v => num(v, v % 1 ? 1 : 0);
    return !gs.length ? '' : `<section class="card"><div class="cab"><h2>Músculos</h2><span class="nota">séries no período</span></div>${g.MC ? g.MC.cartaoLista(itens, {soMapa: true}) : ''}${gs.map(x => `<div class="mus"><div class="cab"><span>${esc(x.nome)}</span><span class="num">${q(x.a)} <span class="nota">· antes ${q(x.b)}</span></span></div><div class="ht-bar"><i style="width:${(x.a / mx * 100).toFixed(1)}%"></i><u style="left:${Math.min(99.4, x.b / mx * 100).toFixed(1)}%"></u></div></div>`).join('')}<p class="nota">O traço marca ${rotAntes}. Série em músculo auxiliar conta meia.</p></section>`;
  }
  const itensDe = ts => { const n = {}; ts.forEach(t => t.exs.forEach(e => { n[e.se.exercicio_id] = (n[e.se.exercicio_id] || 0) + T.contaSeries(e.series); })); return Object.keys(n).map(id => ({ref: id, series: n[id]})); };
  function cartaoRecordes(recs) {
    if (!recs.length) return ''; const por = new Map(); recs.forEach(x => { const id = x.exercicio_id, n = (por.get(id) || {n: 0}).n + 1; por.delete(id); por.set(id, {r: x, n}); });
    const vis = Array.from(por.values()).reverse(), corte = est().recs ? vis.length : 6;
    return `<section class="card"><div class="cab"><h2>Recordes</h2><span class="nota">${recs.length}</span></div><div class="lista">${vis.slice(0, corte).map(({r, n}) => `<div class="item"><span class="g">${esc(nomeEx(r.exercicio_id))}<br><span class="nota">${fmtData(r.data)}${n > 1 ? ' · ' + n + ' vezes no período' : ''}</span></span><span class="num">${esc(r.texto)}</span></div>`).join('')}</div>${vis.length > corte ? `<div class="acoes"><button type="button" class="btn sm" data-a="ht-recs">Ver os ${vis.length} exercícios</button></div>` : ''}</section>`;
  }
  const ponto = d => T.atividades(d, d).length ? '<i class="sm-at" title="Cardio, luta ou esporte"></i>' : '';
  // O que foi anotado fora da musculação no mês, somado por tipo.
  function cartaoAtividades(xs) {
    if (!xs.length) return ''; const por = {}; xs.forEach(x => { const p = por[x.tipo_cardio_id] = por[x.tipo_cardio_id] || {n: 0, min: 0}; p.n++; p.min += x.duracao_min; });
    return `<section class="card" id="ht-ativ"><div class="cab"><h2>Cardio, luta e esporte</h2><span class="nota">${num(soma(xs.map(x => x.duracao_min)), 0)} min</span></div><div class="lista">${Object.keys(por).sort((a, b) => por[b].min - por[a].min).map(k => `<div class="item"><span class="g">${esc(T.nomeAtividade(k))}<br><span class="nota">${pl(por[k].n, 'vez', 'vezes')}</span></span><span class="num">${num(por[k].min, 0)} min</span></div>`).join('')}</div></section>`;
  }
  const intervalo = p => fmtData(p.de) + ' a ' + fmtData(p.ate);
  function vMes(c) {
    const u = est(), h = hoje(), ym = u.mes, porDia = agrupaDia(c.lista), o = compara(c, ym, h), p = o.p, r = o.atual, b = o.antes, tem = b.treinos > 0, de = recsDe(c), na = nomeMes(p.antes.chave);
    const nomes = {}; c.lista.filter(t => t.data.slice(0, 7) === ym).forEach(t => { const k = nomeTreino(t.s); (nomes[k] = nomes[k] || {c: cor(t.s), n: 0}).n++; });
    const cal = grade(ym, porDia, (d, ts) => ts.length ? `<button type="button" class="ht-dia ${cor(ts[ts.length - 1].s)}${d === h ? ' hoje' : ''}" data-a="ht-dia" data-d="${d}" aria-pressed="${u.dia === d}" aria-label="${esc(rotuloDia(d, ts))}"><span>${+d.slice(8)}</span>${ts.length > 1 ? `<em>${ts.length}</em>` : ''}${ponto(d)}</button>` : `<span class="ht-dia${d === h ? ' hoje' : ''}${d > h ? ' fut' : ''}${T.pausa(d) ? ' pausa' : ''}"><span>${+d.slice(8)}</span>${ponto(d)}</span>`);
    const ats = T.atividades(ym + '-01', ultimoDia(ym)), diasPz = T.diasDePausa(ym + '-01', ultimoDia(ym));
    const doDia = u.dia && u.dia.slice(0, 7) === ym ? porDia.get(u.dia) || [] : [];
    const rot = p.parcial ? intervalo(p.antes) : na;
    return `<div class="col grade ht"><div class="coluna">${topo(u)}<section class="card">${navega('mes', maiusc(nomeMes(ym)) + ' ' + ym.slice(0, 4), ym > c.lista[0].data.slice(0, 7), ym < h.slice(0, 7))}
      <div class="ht-cal"><div class="ht-ds" aria-hidden="true">${['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(x => `<span>${x}</span>`).join('')}</div><div class="ht-g">${cal}</div></div>
      ${Object.keys(nomes).length || ats.length || diasPz ? `<p class="ht-leg">${Object.keys(nomes).map(k => `<span class="${nomes[k].c}"><i class="ht-an"></i>${esc(k)} ${nomes[k].n}</span>`).join('')}${ats.length ? `<span><i class="sm-at"></i>Cardio, luta ou esporte ${ats.length}</span>` : ''}${diasPz ? `<span><i class="sm-pz"></i>Pausa, ${pl(diasPz, 'dia', 'dias')}</span>` : ''}</p>` : ''}</section>
      ${doDia.map(t => `<section class="card ht-aberto" data-sessao="${esc(t.id)}"><div class="ht-cab"><i class="ht-an ${cor(t.s)}"></i><span class="g"><b>${esc(nomeTreino(t.s))}</b><small>${linhaResumo(t)}</small></span>${selos(t, de(t.id))}</div>${detalhe(t, de(t.id))}</section>`).join('')}</div>
      <div class="coluna"><section class="card ht-rel"><div class="cab"><h2>Relatório de ${nomeMes(ym)}</h2>${r.treinos && tem ? `<span class="nota">contra ${rot}</span>` : ''}</div>
      ${!r.treinos ? `<p class="nota">Nenhum treino em ${nomeMes(ym)}${p.parcial ? ' até agora' : ''}.${tem ? ' Em ' + rot + ': ' + pl(b.treinos, 'treino', 'treinos') + '.' : ''}</p>` : `<div class="stats">${stat(r.treinos, r.treinos === 1 ? 'treino' : 'treinos', tem && dif(r.treinos, b.treinos))}${stat(r.dias, r.dias === 1 ? 'dia treinado' : 'dias treinados', tem && dif(r.dias, b.dias))}${stat(r.recordes.length, r.recordes.length === 1 ? 'recorde' : 'recordes', tem && dif(r.recordes.length, b.recordes.length))}${stat(num(r.series, 0), r.series === 1 ? 'série' : 'séries', tem && dif(r.series, b.series))}${stat(volTxt(r.volume), 'de volume', tem && dif(r.volume, b.volume, true))}${r.minutos ? stat(durTxt(r.minutos), 'de treino') : ''}</div>${tem ? '' : `<p class="nota">Sem treinos em ${rot} para comparar.</p>`}`}</section>
      ${cartaoAtividades(ats)}
      ${r.treinos ? cartaoMusculos(o, rot, itensDe(c.lista.filter(t => t.data >= p.de && t.data <= p.ate))) + cartaoRecordes(r.recordes) : ''}</div></div>`;
  }
  function vAno(c) {
    const u = est(), h = hoje(), ano = u.ano, o = retrospectiva(ano, h, c), r = o.atual, b = o.antes, tem = b.treinos > 0, porDia = agrupaDia(c.lista), mx = Math.max.apply(null, o.meses.map(m => m.treinos).concat(1)), mm = o.melhorMes;
    const rot = o.p.parcial ? intervalo(o.p.antes) + ' de ' + o.p.antes.chave : o.p.antes.chave;
    const mini = m => m.ym > h.slice(0, 7) ? '' : `<div class="ht-mini"><button type="button" class="ht-mt" data-a="ht-ver-mes" data-m="${m.ym}" aria-label="${m.nome}: ${pl(m.treinos, 'treino', 'treinos')}. Abrir o mês"><b>${maiusc(m.nome)}</b><span>${m.treinos || ''}</span></button><div class="ht-g">${grade(m.ym, porDia, (d, ts) => ts.length ? `<button type="button" class="${cor(ts[ts.length - 1].s)}" data-a="ht-dia" data-d="${d}" aria-label="${esc(rotuloDia(d, ts))}"></button>` : `<span${d > h ? ' class="fut"' : ''}></span>`)}</div></div>`;
    return `<div class="col grade ht"><div class="coluna">${topo(u)}<section class="card ht-retro">${navega('ano', ano, ano > c.lista[0].data.slice(0, 4), ano < h.slice(0, 4))}
      ${!r.treinos ? `<p class="nota">Nenhum treino em ${ano}${o.p.parcial ? ' até agora' : ''}.</p>` : `<div class="val"><span class="big">${r.dias}</span><span class="un">${r.dias === 1 ? 'dia treinado' : 'dias treinados'}</span></div>${tem ? `<p class="nota">Comparação com ${rot}. Dias treinados: ${dif(r.dias, b.dias)}</p>` : `<p class="nota">Sem treinos em ${rot} para comparar.</p>`}
      <div class="stats">${stat(r.maiorSequencia, 'maior sequência, em semanas', tem && dif(r.maiorSequencia, b.maiorSequencia))}${stat(r.recordes.length, r.recordes.length === 1 ? 'recorde' : 'recordes', tem && dif(r.recordes.length, b.recordes.length))}${stat(r.treinos, r.treinos === 1 ? 'treino' : 'treinos', tem && dif(r.treinos, b.treinos))}${stat(num(r.series, 0), r.series === 1 ? 'série' : 'séries', tem && dif(r.series, b.series))}${stat(volTxt(r.volume), 'de volume', tem && dif(r.volume, b.volume, true))}${r.minutos ? stat(durTxt(r.minutos), 'de treino') : ''}</div>
      <p><b>Melhor mês: ${mm.nome}</b>, com ${pl(mm.treinos, 'treino', 'treinos')} e ${volTxt(mm.volume)} de volume.</p>
      <div class="cols ht-cols" role="img" aria-label="Treinos por mês: ${o.meses.map(m => m.nome + ' ' + m.treinos).join(', ')}">${o.meses.map(m => `<div${m === mm ? ' class="mm"' : ''}><b>${m.treinos || ''}</b><i style="--h:${(m.treinos / mx).toFixed(3)}"></i><span>${m.nome.slice(0, 3)}</span></div>`).join('')}</div>`}</section>
      ${cartaoRecordes(r.recordes)}</div>
      <div class="coluna"><section class="card"><div class="cab"><h2>Calendário de ${ano}</h2></div><div class="ht-ano">${o.meses.map(mini).join('')}</div><p class="nota">Toque num dia para abrir o treino ou no nome do mês para ver o relatório.</p></section></div></div>`;
  }
  const topo = u => `<header class="ht-topo"><h1>Histórico</h1><div class="seg" role="group" aria-label="Período">${[['treinos', 'Treinos'], ['mes', 'Mês'], ['ano', 'Ano']].map(x => `<button type="button" data-a="ht-aba" data-v="${x[0]}" aria-pressed="${u.aba === x[0]}">${x[1]}</button>`).join('')}</div></header>`;
  function tela() {
    const a = A(), u = est(), c = coleta();
    if (!c.lista.length) return `${a.faixa()}<div class="col ht"><header class="ht-topo"><h1>Histórico</h1></header><section class="card"><h2>Nenhum treino ainda</h2><p class="nota">Marque a primeira série e o treino aparece aqui, com calendário, sequência de semanas e relatório do mês.</p><div class="acoes"><a class="btn pri" href="#treino">Ir para o treino</a></div></section></div>`;
    return a.faixa() + (u.aba === 'mes' ? vMes(c) : u.aba === 'ano' ? vAno(c) : vTreinos(c));
  }
  // Linha que leva ao histórico, para as telas Hoje e Evolução.
  function atalho() {
    const n = sequencia(comAtividade(feitos().map(t => t.data))).atual;
    return `<a class="ht-at" href="#historico"><span><b>${n > 1 ? n + ' semanas seguidas' : 'Histórico'}</b> <span class="nota">${n > 1 ? 'Histórico e calendário' : 'Treinos feitos e calendário'}</span></span>${SETA}</a>`;
  }

  // ---------- ações ----------
  function mostra(sel) { const el = $(sel); if (el && el.scrollIntoView) el.scrollIntoView({block: 'nearest'}); }
  function acao(nome, b) {
    const a = A(), u = est(), sid = b.dataset.s, s = sid && N.por('tb_sessao', sid), desenha = () => { a.render(true); return true; };
    switch (nome) {
      case 'ht-aba': u.aba = b.dataset.v; solta(u); u.recs = false; desenha(); a.main.scrollTop = 0; return true;
      case 'ht-mais': u.lim += PAGINA; return desenha();
      case 'ht-recs': u.recs = true; return desenha();
      case 'ht-solta': solta(u); return desenha();
      case 'ht-abrir': solta(u); u.aberto = u.aberto === sid ? null : sid; return desenha();
      case 'ht-mes': u.mes = somaMes(u.mes, +b.dataset.n); u.dia = null; u.recs = false; solta(u); return desenha();
      case 'ht-ano': u.ano = String(+u.ano + +b.dataset.n); u.recs = false; return desenha();
      case 'ht-ver-mes': u.aba = 'mes'; u.mes = b.dataset.m; u.dia = null; u.recs = false; solta(u); desenha(); a.main.scrollTop = 0; return true;
      case 'ht-dia': { const d = b.dataset.d, veio = u.aba; solta(u); u.dia = veio === 'mes' && u.dia === d ? null : d; u.aba = 'mes'; u.mes = d.slice(0, 7); desenha(); if (veio !== 'mes') a.main.scrollTop = 0; mostra('.ht-aberto'); return true; }
      case 'ht-editar': if (!s) return desenha(); if (cabeNoTreino(s)) abreNoTreino(s.data_sessao, s.treino_id, sid); else { solta(u); u.edita = sid; desenha(); } return true;
      case 'ht-excluir': if (u.conf !== sid) { solta(u); u.conf = sid; return desenha(); } solta(u); u.aberto = null; excluir(sid); desenha(); a.toast('Treino excluído.'); return true;
      case 'ht-copiar': { const r = copiar(sid, b.dataset.t); solta(u);
        if (r.escolher) { if (!T.treinos().length) { a.toast('Monte um plano antes de copiar.'); return desenha(); } u.copia = sid; return desenha(); }
        if (r.erro) a.toast(r.erro); else a.toast(r.nome + ' de hoje pronto, com as cargas copiadas.');
        if (r.ok || r.ja) abreNoTreino(hoje(), r.treino_id, r.sessao_id); else desenha(); return true; }
    }
    return false;
  }
  function enviar(ev) {
    const f = ev.target, a = A(); if (f.dataset.form !== 'ht-corrige') return false; const muda = {}; let ruim = null;
    f.querySelectorAll('[data-serie]').forEach(el => { const x = N.por('tb_serie', el.dataset.serie), c = CAMPOS.find(k => k[0] === el.dataset.c); if (!x) return;
      const v = leCampo(el.value, x, c); if (v === +x[c[0]]) return;
      if (v == null || v < c[3] || v > c[4]) { ruim = ruim || {el, c}; return; }
      (muda[x.serie_id] = muda[x.serie_id] || {})[c[0]] = v; });
    if (ruim) { ruim.el.focus(); a.toast(ruim.c[2] + ': use de ' + faixa(ruim.c) + '.'); return true; }
    Object.keys(muda).forEach(id => N.grava('tb_serie', Object.assign({}, N.por('tb_serie', id), muda[id])));
    solta(est()); a.render(true); a.toast('Treino corrigido.'); return true;
  }

  g.HT = {tela, acao, enviar, atalho, feitos, recordes, sequencia, maiorSequencia, periodo, mes, retrospectiva, copiar, excluir, noPlano};
})(typeof window !== 'undefined' ? window : globalThis);
