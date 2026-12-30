// Treino guiado (GU): um toque em Começar e o celular conduz o treino por tempo, com sino, voz do próprio aparelho e tela grande.
// Cada série é gravada na hora em que acaba, na mesma tabela das outras (tb_serie). Serve para tiros, circuito e pranchas da rotina e para o cronômetro de rounds, que vira treino livre.
// O tempo é sempre contado pelo relógio do aparelho. Se a tela apagou ou o app fechou, o que já acabou está gravado, e o que passou sem a pessoa ouvir o sino só entra se ela disser que fez.
// Encaixe na tela de treino: GU.entrada(e, cx) e GU.botaoRounds(). Os botões daqui usam data-gu, com o próprio ouvinte.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, RT = g.RT, C = g.CALC, {esc, hoje} = U, feita = T.feita;
  const PREP = 10, VOLTA = 5, TROCA = 5, LACUNA = 5000, VALE = 24 * 36e5, LIM = {rounds: 30, tempo: 5400, descanso: 600};
  const pl = (n, um, varios) => n + ' ' + (n === 1 ? um : varios), copia = o => JSON.parse(JSON.stringify(o));

  // ========== regras, sem tela ==========
  const daCat = exId => (g.CAT && g.CAT.doExercicio(exId)) || {}, nomeEx = id => RT.linhaEx(id).nome || 'Exercício';
  const porTempo = it => { const m = RT.medida(it.se.exercicio_id); return m.t && !m.m; };
  // Prancha lateral e parecidos: o tempo é de cada lado, e o sino avisa a troca.
  const doisLados = it => { const c = daCat(it.se.exercicio_id); return porTempo(it) && (!!c.umLado || /^prancha-(lateral|copenhague)/.test(c.id || '') || /dois lados/i.test((c.execucao || '') + ' ' + (it.te.observacao || ''))); };
  const rotulo = it => { const id = daCat(it.se.exercicio_id).id || ''; return /^tiros/.test(id) ? 'Tiro' : /^(boxe-sombra|saco-de-pancada|rounds-de-luta)$/.test(id) ? 'Round' : 'Série'; };
  const semPeso = it => { const m = RT.medida(it.se.exercicio_id); return !m.c || m.id === 'corpo_lastro' || (RT.linhaEx(it.se.exercicio_id).tipo_equipamento_id === 'peso_corporal' && m.id !== 'corpo_ajuda'); };
  // Repetição não tem relógio: a janela é de 3 segundos por repetição, com folga, e quem acabar antes toca em Pronto.
  const janela = r => Math.max(20, Math.ceil((r * 3 + 5) / 5) * 5);

  // Blocos que dá para guiar: um exercício ou uma supersérie. Se tudo o que falta é por tempo ou com o peso do corpo, guia o treino inteiro;
  // no meio da musculação, só os blocos que têm exercício por tempo.
  function blocos(e) {
    const vistos = new Set(), out = [];
    e.itens.forEach(it => { if (vistos.has(it)) return; const gr = RT.grupoDe(e, it); gr.forEach(y => vistos.add(y)); if (!gr.some(RT.pendente)) return;
      out.push({itens: gr, tempo: gr.some(y => porTempo(y) && RT.pendente(y)), serve: gr.every(y => !RT.medida(y.se.exercicio_id).m), leve: gr.every(y => porTempo(y) || semPeso(y))}); });
    const inteiro = out.length > 0 && out.some(b => b.tempo) && out.every(b => b.serve && (b.tempo || b.leve));
    return {inteiro, blocos: inteiro ? out : out.filter(b => b.tempo && b.serve)};
  }
  // Dor que manda parar ou pular (a tela de treino avisa no exercício): {sessao_exercicio_id: aviso}. O exercício já trocado por outro não conta.
  function dores(e) {
    const s = e.sessao, aj = s.treino_id ? T.ajustesDor(s.treino_id, s.data_sessao) : {}, out = {};
    e.itens.forEach(it => { const x = it.te && it.te.exercicio_id === it.se.exercicio_id && aj[it.te.treino_exercicio_id]; if (x && (x.tipo === 'parar' || x.tipo === 'pular')) out[it.se.sessao_exercicio_id] = x.texto; }); return out;
  }
  const semDor = (e, dor) => Object.assign({}, e, {itens: e.itens.filter(it => !dor[it.se.sessao_exercicio_id])});
  // Os blocos com o exercício que dói à parte, mesmo no meio de uma supersérie: ele só entra se a pessoa marcar.
  function separa(b, dor) {
    const out = []; b.blocos.forEach(q => { const mal = q.itens.filter(it => dor[it.se.sessao_exercicio_id]), bem = q.itens.filter(it => !mal.includes(it));
      if (bem.some(it => RT.pendente(it) && (b.inteiro || porTempo(it)))) out.push(mal.length ? Object.assign({}, q, {itens: bem}) : q); mal.filter(RT.pendente).forEach(it => out.push(Object.assign({}, q, {itens: [it], dor: dor[it.se.sessao_exercicio_id]}))); });
    return {inteiro: b.inteiro, blocos: out};
  }
  // Transforma as séries que faltam numa fila de passos: {tipo: 'prep' | 'work' | 'rest', seg, ...}. A ordem e o descanso são os da tela de treino (RT.seguinte).
  // o: {ids: sessao_exercicio_id a guiar, cargas: {seid: kg}, rasc: números digitados e ainda não marcados, descanso: segundos}
  function passos(e, d, tid, o) {
    o = o || {}; const itens = e.itens.filter(it => !o.ids || o.ids.includes(it.se.sessao_exercicio_id)).map(it => Object.assign({}, it, {series: it.series.map(x => Object.assign({}, x))})), e2 = Object.assign({}, e, {itens}), dicas = new Map(), out = [], falta = [];
    const dica = it => dicas.get(it) || (dicas.set(it, RT.dica(it, d, tid)), dicas.get(it));
    let nx = RT.retoma(e2), ant = null;
    for (let k = 0; nx && k < 400; k++) {
      const {it, x} = nx, j = it.series.indexOf(x), px = dica(it), med = px.med, seid = it.se.sessao_exercicio_id, v = Object.assign({}, RT.previsto(it, j, px), (o.rasc || {})[x.serie_id]);
      if (med.c && v.c == null && (o.cargas || {})[seid] != null) v.c = o.cargas[seid];
      if (med.c && v.c == null && !semPeso(it) && !falta.includes(seid)) falta.push(seid);
      const normais = it.series.filter(y => !RT.aquec(y) && !RT.drop(y)), n = normais.length, rot = RT.aquec(x) ? 'Aquecimento' : RT.drop(x) ? 'Drop' : n > 1 ? rotulo(it) + ' ' + (normais.indexOf(x) + 1) + ' de ' + n : '';
      const p = {tipo: 'work', seg: med.r ? janela(v.r || 1) : Math.max(5, v.t || 30), sid: x.serie_id, seid, ex: it.se.exercicio_id, nome: nomeEx(it.se.exercicio_id), rot, ultimo: n > 1 && normais.indexOf(x) === n - 1, nota: it.te.observacao || '', c: med.c || med.r ? Math.max(0, v.c || 0) : null, comCarga: med.c && v.c > 0, r: med.r ? Math.max(1, Math.round(v.r || 1)) : null, falha: x.tipo_serie_id === 'falha' && med.r, grava: true};
      if (!med.r) p.t = p.seg;
      if (ant) { const muda = ant.it !== it, base = o.descanso != null ? o.descanso : RT.descansoDe(ant.it, ant.x), seg = nx.descansa ? base : RT.drop(x) ? TROCA : Math.min(15, base); if (seg > 0) out.push({tipo: 'rest', seg: Math.max(muda ? 10 : TROCA, seg), troca: !nx.descansa}); }
      if (doisLados(it)) { out.push(Object.assign({}, p, {grava: false, lado: 1}), {tipo: 'rest', seg: TROCA, vira: true}); p.lado = 2; }
      out.push(p);
      x.concluida_em = new Date(Date.UTC(2100, 0, 1) + k * 1000).toISOString(); x.carga_kg = p.c; x.repeticoes = p.r; if (p.t) x.tempo_segundos = p.t;      // de mentira, só na cópia: diz qual vem depois
      ant = {it, x}; nx = RT.seguinte(e2, it, x);
    }
    return {passos: out.length ? [{tipo: 'prep', seg: PREP}].concat(out) : [], falta};
  }
  const total = ps => ps.reduce((s, p) => s + p.seg, 0);
  const proximo = (ps, i) => { for (let k = i; k < ps.length; k++) if (ps[k].tipo === 'work') return k; return -1; };

  // ---------- o relógio: st = {passos, i, fim, pausado, resto, ...}; fim é a hora em que o passo atual acaba ----------
  // Anda até a hora dada e devolve as séries que terminaram, cada uma com a hora em que terminou.
  function anda(st, agora) {
    const out = [];
    while (!st.pausado && !st.acabou && agora >= st.fim) { const p = st.passos[st.i]; if (p.tipo === 'work' && p.grava) out.push({p, em: st.fim}); if (st.i + 1 >= st.passos.length) { st.acabou = true; break; } st.i++; st.fim += st.passos[st.i].seg * 1000; }
    return out;
  }
  // Vai para o passo k. Entrando direto num passo de esforço, dá alguns segundos para a pessoa se posicionar.
  function vai(st, k, agora, resto) {
    if (k < 0 || k >= st.passos.length) { st.acabou = true; return; }
    if (resto != null) st.passos[k] = Object.assign({}, st.passos[k], {seg: Math.max(1, Math.ceil(resto / 1000))});
    if (st.passos[k].tipo === 'work') st.passos.splice(k, 0, {tipo: 'prep', seg: VOLTA});
    st.i = k; st.pausado = false; st.resto = null; st.fim = agora + st.passos[k].seg * 1000;
  }
  function pausa(st, agora) { if (!st.pausado) { st.resto = Math.max(0, st.fim - agora); st.pausado = true; } }
  function continua(st, agora) { if (!st.pausado) return; if (st.passos[st.i].tipo === 'work') return vai(st, st.i, agora, st.resto); st.pausado = false; st.fim = agora + st.resto; st.resto = null; }
  // Quanto do tempo pedido já foi feito neste passo.
  const feitoAte = (st, agora) => { const p = st.passos[st.i], falta = st.pausado ? st.resto : Math.max(0, st.fim - agora); return Math.max(1, Math.round((p.t || p.seg) - falta / 1000)); };
  // Acabou antes do tempo. Repetição entra como prevista; tempo entra com o que foi feito.
  function encerra(st, agora) {
    const p = Object.assign({}, st.passos[st.i]), out = []; if (p.tipo !== 'work') return out; if (p.t) p.t = feitoAte(st, agora);
    if (p.grava) out.push({p, em: agora}); else { const k = proximo(st.passos, st.i + 1); if (k > 0 && p.t) st.passos[k] = Object.assign({}, st.passos[k], {seg: p.t, t: p.t}); }      // o segundo lado fica igual ao primeiro
    segue(st, st.i + 1, agora); return out;
  }
  function segue(st, k, agora) { if (k >= st.passos.length) { st.acabou = true; return; } st.i = k; st.pausado = false; st.resto = null; st.fim = agora + st.passos[k].seg * 1000; }
  // Pular: no descanso, já começa a próxima; no esforço, larga esta série (os dois lados) sem gravar.
  function pula(st, agora) {
    const p = st.passos[st.i]; if (p.tipo === 'prep') return segue(st, st.i + 1, agora);
    vai(st, p.tipo === 'rest' ? proximo(st.passos, st.i) : st.passos.findIndex((q, k) => k > st.i && q.tipo === 'work' && q.sid !== p.sid), agora);
  }
  // A tela ficou parada de "visto" até agora. segue: nada se perdeu. recomeca: o esforço começou sem a pessoa ouvir. pergunta: séries inteiras passaram.
  function ausencia(st, visto, agora) {
    if (st.pausado || st.acabou) return {tipo: 'segue'}; const c = copia(st), feitas = anda(c, agora); if (feitas.length) return {tipo: 'pergunta', feitas, visto};
    return c.i !== st.i && c.passos[c.i].tipo === 'work' ? {tipo: 'recomeca', i: c.i} : {tipo: 'segue'};
  }
  // Resposta: as n primeiras foram feitas. Devolve o que gravar e deixa o relógio parado na próxima.
  function responde(st, a, n, agora) {
    const fez = a.feitas.slice(0, n); let k = st.i, resto = Math.max(1000, st.fim - a.visto);
    if (fez.length) { const u = fez[fez.length - 1].p; k = proximo(st.passos, st.passos.findIndex(p => p.sid === u.sid && p.grava) + 1); resto = null; } else if (st.passos[k].tipo !== 'work') { k = proximo(st.passos, k); resto = null; }
    vai(st, k, agora, resto); return fez;
  }

  // ---------- gravar ----------
  // O mesmo registro do botão Série feita. Série que outro aparelho já marcou não é tocada; se a linha sumiu, entra outra no lugar.
  function grava(st, p, em) {
    const s = N.por('tb_sessao', st.sid); if (!s || !N.por('tb_sessao_exercicio', p.seid)) return null; const quando = new Date(em).toISOString();
    let x = N.por('tb_serie', p.sid); if (!x) { const id = RT.insereSeries(p.seid, T.seriesDe(p.seid).length, [{}])[0]; x = id && N.por('tb_serie', id); } if (!x || feita(x)) return null;
    const nova = RT.com(Object.assign({}, x, {carga_kg: p.c, repeticoes: p.r, rir: p.falha ? 0 : x.rir, concluida_em: quando}), {tempo_segundos: p.t ? Math.min(RT.LIM.tempoMax, Math.round(p.t)) : null, distancia_m: null});
    if (N.modo !== 'local' || !N.gravaLote([['tb_serie', [nova]]])) N.grava('tb_serie', nova);      // com conta, a fila guarda na hora; na demonstração só o lote guarda, e o resto espera quase um segundo
    const s1 = RT.retomada(s); if (s1 !== s || (!s1.iniciada_em && s.data_sessao === U.iso(new Date(st.ini)))) N.grava('tb_sessao', Object.assign({}, s1, {iniciada_em: s1.iniciada_em || new Date(st.ini).toISOString()}));
    return x.serie_id;
  }

  // ---------- cronômetro de rounds ----------
  const MODOS = [{id: 'boxe', nome: 'Boxe', n: 3, t: 180, d: 60, ex: 'rounds-de-luta'}, {id: 'muay', nome: 'Muay thai', n: 5, t: 180, d: 120, ex: 'rounds-de-luta'}, {id: 'jiu', nome: 'Jiu-jítsu', n: 5, t: 300, d: 60, ex: 'rounds-de-luta'}, {id: 'mma', nome: 'MMA', n: 3, t: 300, d: 60, ex: 'rounds-de-luta'}, {id: 'tabata', nome: 'Tabata', n: 8, t: 20, d: 10, ex: 'tiros-no-cardio'}];
  const FAZER = ['rounds-de-luta', 'saco-de-pancada', 'boxe-sombra', 'pular-corda', 'tiros-no-cardio', 'tiros-de-corrida'];
  // Vira treino livre: entra no que já está aberto, se houver, ou num novo. As séries nascem com o tempo do round.
  function criaRounds(c, aberta) {
    let s = aberta; if (!s) s = RT.gravaRascunho(Object.assign(RT.rascunho(hoje(), null), {itens: []})).sessao;
    if (!aberta) N.grava('tb_sessao', Object.assign({}, s, {nome: (c.nome || 'Rounds') + ', ' + pl(c.n, 'round', 'rounds')}));
    const seid = RT.somaExercicio(s.sessao_id, g.CAT.usar(c.ex), null, {series: 0}); RT.insereSeries(seid, 0, Array.from({length: c.n}, () => ({tempo_segundos: c.t}))); return {sid: s.sessao_id, seid, nova: !aberta};
  }

  g.GU = {blocos, passos, total, anda, vai, pausa, continua, encerra, pula, ausencia, responde, grava, criaRounds, janela, MODOS, FAZER, entrada: () => '', botaoRounds: () => ''};
  if (!g.document || !g.document.body) return;                          // nos testes de regra não há tela

  // ========== guardado no aparelho ==========
  const chave = n => 'ps2:guiado' + n + ':' + N.uid, le = n => { try { return JSON.parse(localStorage.getItem(chave(n)) || 'null'); } catch (e) { return null; } }, poe = (n, v) => { try { if (v) localStorage.setItem(chave(n), JSON.stringify(v)); else localStorage.removeItem(chave(n)); } catch (e) { /* sem espaço: segue na memória */ } };
  let aba = null; try { aba = sessionStorage.getItem('ps2:guiado-aba') || U.uuid(); sessionStorage.setItem('ps2:guiado-aba', aba); } catch (e) { aba = U.uuid(); }
  const pref = () => Object.assign({sino: true, voz: true}, le('-prefs')), app = () => g.__app, prefApp = k => ((app() || {}).prefs || {})[k] !== false;
  const vibra = p => { try { if (navigator.vibrate && prefApp('vibracao')) navigator.vibrate(p); } catch (e) {} };
  let st = null, tela = null, tick = null, ult = 0, salvo = 0, pergunta = null, cfg = null, ajuste = null, dito = '';
  const salva = () => { if (!st) return; salvo = Date.now(); st.visto = salvo; st.aba = aba; poe('', st); };

  // ========== sino ==========
  // As batidas são marcadas com antecedência no relógio do áudio: saem na hora mesmo com a tela ocupada.
  let ctx = null, base = null; const marcados = new Map();
  function ligaSom() { try { ctx = ctx || new (g.AudioContext || g.webkitAudioContext)(); if (ctx.state !== 'running') { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); } } catch (e) { ctx = null; } }
  function toca(t, freqs, dur, vol, tipo, lista) {
    freqs.forEach(([f, v]) => { const o = ctx.createOscillator(), gn = ctx.createGain(); o.type = tipo || 'sine'; o.frequency.value = f; gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(vol * v, t + 0.006); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(gn); gn.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02); lista.push(o); });
  }
  const sino = (t, n, l) => { for (let k = 0; k < n; k++) toca(t + k * 0.42, [[740, 1], [1117, 0.6], [1870, 0.35], [2790, 0.15]], 1.5, 0.42, 'sine', l); };
  const madeira = (t, l) => { for (let k = 0; k < 3; k++) toca(t + k * 0.16, [[1250, 1], [2100, 0.5]], 0.07, 0.4, 'square', l); };
  const bipe = (t, l) => toca(t, [[880, 1]], 0.14, 0.3, 'sine', l);
  const cala = () => { marcados.forEach(l => l.forEach(o => { try { o.stop(); } catch (e) {} })); marcados.clear(); base = null; };
  function agenda() {
    if (!st || st.pausado || st.acabou || !pref().sino || !ctx || ctx.state !== 'running') return;
    const ag = Date.now(); if (!base) base = {wall: ag, ctx: ctx.currentTime}; const em = ms => base.ctx + (ms - base.wall) / 1000; let fim = st.fim;
    for (let k = st.i; k < st.passos.length && k < st.i + 8; k++) { if (k > st.i) fim += st.passos[k].seg * 1000; if (marcados.has(k)) continue;
      const p = st.passos[k], prox = st.passos[k + 1], l = [], t = em(fim), se = (q, f) => { if (q > ctx.currentTime + 0.02) f(q); };
      if (p.tipo === 'work') { if (p.seg >= 30) se(t - 10, q => madeira(q, l)); se(t, q => sino(q, !prox ? 3 : prox.vira ? 1 : 2, l)); }
      else { [3, 2, 1].forEach(s => se(t - s, q => bipe(q, l))); if (prox) se(t, q => sino(q, 1, l)); }
      marcados.set(k, l); }
  }
  const desvio = ag => base && ctx ? Math.abs((ctx.currentTime - base.ctx) - (ag - base.wall) / 1000) : Infinity;

  // ========== voz do aparelho ==========
  const vozPt = () => { try { const vs = speechSynthesis.getVoices().filter(v => /^pt/i.test(v.lang)), nota = v => (/^pt[-_]br/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0); return vs.sort((a, b) => nota(b) - nota(a))[0] || null; } catch (e) { return null; } };
  let tVoz = null; try { speechSynthesis.getVoices(); speechSynthesis.addEventListener('voiceschanged', () => { if (tela && tela.dataset.modo === 'preparo') pintaVoz(); }); } catch (e) { /* aparelho sem voz: só o sino */ }
  const cale = () => { clearTimeout(tVoz); try { if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); } catch (e) {} };
  function fala(txt, espera) { const v = pref().voz && vozPt(); if (!v || !txt) return; clearTimeout(tVoz); const diz = () => { cale(); try { const u = new SpeechSynthesisUtterance(txt); u.voice = v; u.lang = v.lang; speechSynthesis.speak(u); } catch (e) {} }; if (espera) tVoz = setTimeout(diz, espera); else diz(); }
  const porExtenso = s => { const m = Math.floor(s / 60), r = s % 60; return [m ? pl(m, 'minuto', 'minutos') : '', r ? pl(r, 'segundo', 'segundos') : ''].filter(Boolean).join(' e '); };
  const un = () => RT.prefs().unidade, detalhe = p => [p.r ? pl(p.r, 'repetição', 'repetições') : '', p.comCarga ? C.txtUn(p.c, un()) : '', p.lado ? 'lado ' + p.lado + ' de 2' : ''].filter(Boolean).join(' · ');
  const dizEx = p => p.nome + (p.r ? ', ' + pl(p.r, 'repetição', 'repetições') : p.lado ? ', um lado de cada vez' : '');
  function anuncia() {
    const p = st.passos[st.i], k = proximo(st.passos, st.i + 1), nx = st.passos[k]; let ant = null; for (let j = st.i - 1; j >= 0 && !ant; j--) if (st.passos[j].tipo === 'work') ant = st.passos[j];
    if (p.tipo === 'work') { vibra([300, 100, 300]); return fala(p.lado === 2 ? '' : p.ultimo ? 'Último. ' + (p.r ? dizEx(p) : '') : p.rot ? p.rot.replace(/ de \d+$/, '') + (p.r ? '. ' + dizEx(p) : '') : p.nome, 900); }
    vibra([200, 100, 200]); if (p.vira) return fala('Troque de lado', 500); if (!nx) return;
    if (p.tipo === 'prep') return fala((p.seg >= PREP ? 'Prepare-se. ' : '') + dizEx(nx));
    const muda = !ant || ant.ex !== nx.ex; fala((p.troca ? 'Agora, ' : 'Descanso, ' + porExtenso(p.seg) + '. ' + (muda ? 'Depois, ' : '')) + (muda || p.troca ? dizEx(nx) : ''), 1300);
  }

  // ========== tela acesa ==========
  let trava = null; const seguraTela = 'wakeLock' in navigator;
  async function acesa(quer) { try { if (quer && prefApp('telaAcesa')) { if (!trava && seguraTela && document.visibilityState === 'visible') { const t = await navigator.wakeLock.request('screen'); if (!st) return void t.release(); trava = t; t.addEventListener('release', () => { if (trava === t) trava = null; }); } } else if (trava) { const t = trava; trava = null; await t.release(); } } catch (e) { trava = null; } }

  // ========== a tela ==========
  const IC = {play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', luva: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 3h5"/></svg>'};
  const FUNDO = ['.topo', '#novo', '#app', '#timer', '#tabs'], relogio = s => s >= 3600 ? Math.floor(s / 3600) + ':' + U.pad(Math.floor(s % 3600 / 60)) + ':' + U.pad(s % 60) : U.seg2(s), curtoT = s => s < 60 ? s + ' s' : U.seg2(s) + ' min';
  function abre(modo, html) {
    if (!tela) { tela = document.createElement('div'); tela.id = 'guiado'; tela.setAttribute('role', 'dialog'); tela.setAttribute('aria-modal', 'true'); tela.setAttribute('aria-label', 'Treino guiado'); tela.tabIndex = -1; document.body.appendChild(tela); FUNDO.forEach(s => { const el = document.querySelector(s); if (el) el.inert = true; }); }
    tela.dataset.modo = modo; tela.className = 'gu gu-' + modo; tela.innerHTML = html; tela.scrollTop = 0; tela.focus({preventScroll: true});
  }
  function fecha() { if (!tela) return; tela.remove(); tela = null; cfg = null; pergunta = null; ajuste = null; FUNDO.forEach(s => { const el = document.querySelector(s); if (el) el.inert = false; }); }
  function solta() { clearInterval(tick); tick = null; cala(); cale(); st = null; acesa(false); }
  const interruptor = (k, nome, nota) => `<div class="gu-op"><span><b>${nome}</b><small${k === 'voz' ? ' id="gu-voz-n"' : ''}>${nota}</small></span><button type="button" class="interruptor" role="switch" data-gu="pref" data-k="${k}" aria-checked="${pref()[k]}" aria-label="${nome}"><i></i></button></div>`;
  const notaVoz = () => vozPt() ? 'Diz o que vem depois, em português.' : 'Este aparelho não tem voz em português. Fica só o sino.';
  const pintaVoz = () => { const el = document.querySelector('#gu-voz-n'); if (el) el.textContent = notaVoz(); };
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const opcoes = () => `<div class="gu-ops">${interruptor('sino', 'Sino', 'No começo e no fim, com aviso nos 10 segundos finais.')}${interruptor('voz', 'Voz', notaVoz())}</div>
    <p class="gu-av">Deixe o app aberto na tela: com o celular bloqueado, o sino pode não tocar.${seguraTela && prefApp('telaAcesa') ? '' : ' Este aparelho pode apagar a tela sozinho: aumente o tempo de tela nos ajustes dele.'}${iphone ? ' No iPhone, tire do modo silencioso.' : ''} <button type="button" class="lkb" data-gu="testa">Testar o som</button></p>`;
  const cab = (titulo, sub) => `<header class="gu-cab"><div><h1>${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div><button type="button" class="gu-x" data-gu="fecha" aria-label="Fechar">${IC.x}</button></header>`;
  const minutos = s => Math.max(1, Math.round(s / 60)) + ' min';

  // ---------- antes de começar um treino da rotina ----------
  const noRascunho = sid => { const v = app().E.virt; return Object.keys(v).find(q => v[q] && v[q].sessao.sessao_id === sid); };
  const idsDe = b => b.itens.map(it => it.se.sessao_exercicio_id);
  const passosDe = o => passos(cfg.v, cfg.e.sessao.data_sessao, cfg.e.sessao.treino_id, Object.assign({cargas: cfg.cargas, rasc: app().E.ui.trRasc}, o)), plano = () => passosDe({ids: [].concat(...cfg.bl.filter((b, i) => cfg.sim[i]).map(idsDe))});
  function resumoBloco(b) { return b.itens.map(it => { const p = passosDe({ids: [it.se.sessao_exercicio_id]}).passos.filter(x => x.grava); if (!p.length) return ''; const q = p[p.length - 1]; return `<b>${esc(nomeEx(it.se.exercicio_id))}</b><small>${p.length} × ${q.r ? pl(q.r, 'repetição', 'repetições') : curtoT(q.t) + (q.lado ? ' de cada lado' : '')} · descanso ${curtoT(it.te.descanso_segundos || RT.prefs().descanso_padrao_segundos)}</small>`; }).join(''); }
  // O corte de "tenho 30 minutos" (js/diacurto.js): guia só o que ficou para hoje. Quem grava o rascunho usa sempre o treino inteiro.
  const curto = e => g.DC ? g.DC.vale(e) : e;
  function preparo(sid) {
    const k = noRascunho(sid), s = N.por('tb_sessao', sid), e = k ? app().E.virt[k] : s && RT.monta(s); if (!e) return; const v = curto(e), dor = dores(v), b = separa(blocos(v), dor); if (!b.blocos.length) return; cfg = {e, v, bl: b.blocos, inteiro: b.inteiro, cargas: {}, sim: []};
    const vez = RT.retoma(semDor(v, dor)), at = b.blocos.findIndex(q => q.itens.some(it => vez && it === vez.it)); cfg.sim = b.blocos.map((q, i) => !q.dor && (b.inteiro || i === Math.max(0, at))); pintaPreparo();
  }
  function pintaPreparo() {
    const p = plano(), faltam = p.falta, reps = p.passos.some(x => x.r), varios = cfg.bl.length > 1 || cfg.bl.some(b => b.dor), y = tela ? tela.scrollTop : 0;
    abre('preparo', `${cab('Treino guiado', p.passos.length ? minutos(total(p.passos)) + ', com descanso' : 'Escolha o que guiar')}
      <p>Toque em Começar e deixe o celular onde dê para ver e ouvir. Cada série é marcada sozinha quando acaba.</p>
      <ul class="gu-bl">${cfg.bl.map((b, i) => `<li><label for="gu-b${i}">${varios ? `<input type="checkbox" id="gu-b${i}" data-gu-b="${i}"${cfg.sim[i] ? ' checked' : ''}>` : ''}<span>${resumoBloco(b)}${b.dor ? `<small class="gu-dor">${esc(b.dor)}</small>` : ''}</span></label></li>`).join('')}</ul>
      ${Array.from(new Set(faltam.concat(Object.keys(cfg.cargas)))).map((id, i) => `<label class="campo" for="gu-c${i}"><span>${esc(nomeEx(cfg.e.itens.find(it => it.se.sessao_exercicio_id === id).se.exercicio_id))}: carga, ${un() === 'lb' ? 'lb' : 'kg'}</span><input id="gu-c${i}" data-gu-c="${esc(id)}" type="text" inputmode="decimal" autocomplete="off" value="${cfg.cargas[id] == null ? '' : esc(C.txt(cfg.cargas[id], un()))}"></label>`).join('')}
      ${reps ? '<p class="nota">Nos exercícios de repetição, o tempo é uma folga para completar. O número entra como previsto, e no descanso dá para corrigir.</p>' : ''}
      ${opcoes()}<div class="gu-pe"><button type="button" class="btn pri" data-gu="comeca"${p.passos.length ? '' : ' disabled'}>${IC.play}Começar</button></div>`);
    tela.scrollTop = y;
  }

  // ---------- antes de começar os rounds ----------
  function rounds() { const u = le('-rounds'), m = MODOS[0]; cfg = Object.assign({rounds: true, modo: m.id, n: m.n, t: m.t, d: m.d, ex: m.ex}, u); if (!FAZER.includes(cfg.ex)) cfg.ex = m.ex; pintaRounds(); }
  const passo = (k, rot, txt) => `<div class="gu-st"><span id="gu-r-${k}">${rot}</span><button type="button" data-gu="r-menos" data-k="${k}" aria-label="Menos, ${rot.toLowerCase()}">−</button><output aria-labelledby="gu-r-${k}">${txt}</output><button type="button" data-gu="r-mais" data-k="${k}" aria-label="Mais, ${rot.toLowerCase()}">+</button></div>`;
  function pintaRounds() {
    const y = tela ? tela.scrollTop : 0, nomeDe = id => g.CAT.por(id).nome;
    abre('preparo', `${cab('Rounds', minutos(cfg.n * cfg.t + (cfg.n - 1) * cfg.d) + ', com descanso')}
      <div class="gu-md" role="group" aria-label="Modelos">${MODOS.map(m => `<button type="button" data-gu="modo" data-k="${m.id}" aria-pressed="${cfg.modo === m.id}"><b>${m.nome}</b><small>${m.n} × ${U.seg2(m.t)}</small></button>`).join('')}</div>
      <div class="gu-sts">${passo('n', 'Rounds', cfg.n)}${passo('t', 'Tempo do round', U.seg2(cfg.t))}${passo('d', 'Descanso', cfg.d ? U.seg2(cfg.d) : 'sem')}</div>
      <label class="campo" for="gu-ex"><span>O que você vai fazer</span><select id="gu-ex" data-gu-ex>${FAZER.map(id => `<option value="${id}"${cfg.ex === id ? ' selected' : ''}>${esc(nomeDe(id))}</option>`).join('')}</select></label>
      <p class="nota">Os rounds entram no seu histórico, como qualquer treino.</p>
      ${opcoes()}<div class="gu-pe"><button type="button" class="btn pri" data-gu="comeca">${IC.play}Começar</button></div>`);
    tela.scrollTop = y;
  }
  const DEGRAU = {n: () => 1, t: v => v < 60 ? 5 : v < 180 ? 15 : 30, d: v => v < 30 ? 5 : 15};
  function mexe(k, dir) { const min = k === 'n' ? 1 : k === 't' ? 10 : 0, max = {n: LIM.rounds, t: LIM.tempo, d: LIM.descanso}[k], q = DEGRAU[k](dir < 0 ? cfg[k] - 1 : cfg[k]); cfg[k] = Math.max(min, Math.min(max, cfg[k] + dir * q)); cfg.modo = (MODOS.find(m => m.n === cfg.n && m.t === cfg.t && m.d === cfg.d && m.id === cfg.modo) || {}).id || ''; pintaRounds(); }

  // ---------- começar ----------
  function comeca() {
    const a = app(), u = a.E.ui; let ps, sid, extra = {};
    if (cfg.rounds) {
      const m = MODOS.find(x => x.id === cfg.modo), sAb = u.trTela && N.por('tb_sessao', u.trTela.sid), livre = sAb && !sAb.treino_id && !sAb.concluida_em && sAb.data_sessao === hoje() && T.exDaSessao(sAb.sessao_id).length < RT.LIM.exercicios ? sAb : null;
      poe('-rounds', {modo: cfg.modo, n: cfg.n, t: cfg.t, d: cfg.d, ex: cfg.ex}); const r = criaRounds(Object.assign({nome: m ? m.nome : 'Rounds'}, {n: cfg.n, t: cfg.t, ex: cfg.ex}), livre); sid = r.sid; extra = {avulso: r.seid, nova: r.nova};
      ps = passos(RT.monta(N.por('tb_sessao', sid)), hoje(), null, {ids: [r.seid], descanso: cfg.d}).passos;
    } else {
      const f = plano(); if (f.falta.length) { const el = tela.querySelector('[data-gu-c="' + f.falta[0] + '"]'); if (el) el.focus(); return a.toast('Informe a carga antes de começar. Sem peso, digite 0.'); }
      const s0 = cfg.e.sessao, ja = cfg.e.virtual && T.sessaoDe(s0.treino_id, s0.data_sessao); if (ja) { fecha(); a.render(true); return preparo(ja.sessao_id); }      // o mesmo treino chegou de outro aparelho enquanto esta tela estava aberta
      sid = s0.sessao_id; ps = f.passos; if (cfg.e.virtual) { const k = noRascunho(sid); RT.gravaRascunho(cfg.e); if (k) delete a.E.virt[k]; }
      const s = N.por('tb_sessao', sid); if (!s) { fecha(); return a.render(true); } if (s.pausada_em) N.grava('tb_sessao', RT.retomada(s));
    }
    if (!ps.length) return; g.TR.timer.parar(); Object.assign(u, {trSessao: sid, trDia: hoje(), treinoSel: null, trSerie: null, trAberto: null, fim: false}); const ag = Date.now();
    st = Object.assign({v: 1, uid: N.uid, sid, passos: ps, i: 0, fim: ag + ps[0].seg * 1000, pausado: false, resto: null, ini: ag, feitos: {}, ordem: []}, extra); cfg = null; roda(true);
  }
  function roda(avisa) { ult = Date.now(); ligaSom(); cala(); pinta(); agenda(); if (avisa && base && st.passos[st.i].tipo === 'work') { const l = []; sino(ctx.currentTime + 0.05, 1, l); marcados.set('ja', l); } if (avisa) anuncia(); salva(); acesa(true); clearInterval(tick); tick = setInterval(bate, 200); }
  function anota(fs) { fs.forEach(({p, em}) => { const id = grava(st, p, em); if (!id) return; st.feitos[id] = {p, em}; st.ordem.push(id); delete (app().E.ui.trRasc || {})[p.sid]; }); if (fs.length) { const f = st.ordem[st.ordem.length - 1]; ajuste = f && st.feitos[f].p.r ? f : null; } }

  // ---------- o relógio na tela ----------
  function bate() {
    if (!st) return; const ag = Date.now(), parada = ag - ult; if (st.pausado) { ult = ag; return; }
    if (parada > LACUNA && !(ctx && ctx.state === 'running' && pref().sino && desvio(ag) < 1.5)) { if (volto(ult, ag)) return; }
    ult = ag; if (ctx && ctx.state === 'running' && desvio(ag) > 0.25) { cala(); agenda(); }
    const i = st.i, fs = anda(st, ag); anota(fs); if (st.acabou) return termina(); if (st.i !== i) { ajuste = fs.length ? ajuste : st.passos[st.i].tipo === 'rest' ? ajuste : null; salva(); pinta(); agenda(); anuncia(); } else { numeros(ag); if (ag - salvo > 3000) salva(); }
  }
  // Voltou de uma parada: decide se segue, recomeça a série que ninguém ouviu começar ou pergunta. Verdadeiro se já cuidou da tela.
  function volto(visto, ag) {
    const a = ausencia(st, visto, ag); ult = ag; if (a.tipo === 'segue') return false;
    if (a.tipo === 'recomeca') { segue(st, a.i, ag); roda(true); return true; }
    pergunta = a; mostraPergunta(); return true;
  }
  function mostraPergunta() {
    cala(); cale(); clearInterval(tick); tick = null; poe('', Object.assign({}, st, {visto: pergunta.visto, aba})); const n = pergunta.feitas.length, min = Math.round((Date.now() - pergunta.visto) / 60000), nomes = Array.from(new Set(pergunta.feitas.map(f => f.p.nome)));
    abre('volta', `${cab0('Você voltou')}<p>O app ficou parado por ${min < 1 ? 'menos de 1 minuto' : pl(min, 'minuto', 'minutos')}. Pelo relógio, ${n === 1 ? 'passou 1 série' : 'passaram ' + n + ' séries'} de ${esc(nomes.slice(0, 2).join(' e '))}${nomes.length > 2 ? ' e outros' : ''}.</p><h2>Quantas você fez?</h2>
      <div class="gu-q" role="group" aria-label="Quantas séries você fez">${Array.from({length: n + 1}, (_, k) => `<button type="button" data-gu="fez" data-k="${k}">${k === 0 ? 'Nenhuma' : k === n && n > 1 ? 'Todas, ' + n : k}</button>`).join('')}</div><p class="nota">As anteriores já estão guardadas. O treino segue logo depois da resposta.</p>`);
  }
  const cab0 = t => `<header class="gu-cab"><div><h1>${t}</h1></div></header>`;

  function pinta() {
    const p = st.passos[st.i], k = p.tipo === 'work' ? st.i : proximo(st.passos, st.i), w = st.passos[k] || {}, trab = p.tipo === 'work', nx = trab ? st.passos[proximo(st.passos, st.i + 1)] : null, dp = st.passos[st.i + 1] || {}, fz = ajuste && st.feitos[ajuste], series = st.passos.filter(x => x.grava), pos = series.findIndex(x => x.sid === w.sid), pr = pref();
    abre('indo', `<header class="gu-topo"><button type="button" class="gu-x" data-gu="sair" aria-label="Parar o treino guiado">${IC.x}</button><p id="gu-res"></p><div class="gu-lig"><button type="button" data-gu="pref" data-k="sino" aria-pressed="${pr.sino}">Sino</button><button type="button" data-gu="pref" data-k="voz" aria-pressed="${pr.voz}">Voz</button></div></header>
      <div class="gu-bar" role="img" aria-label="Série ${pos + 1} de ${series.length}">${series.map((x, j) => `<i class="${j < pos ? 'ok' : j === pos ? 'at' : ''}"></i>`).join('')}</div>
      <main class="gu-meio"><p class="gu-fase" role="status">${st.pausado ? 'Pausado' : trab ? esc(w.rot || 'Agora') : p.vira ? 'Troque de lado' : p.tipo === 'prep' ? 'Prepare-se' : p.troca ? 'Próximo exercício' : 'Descanso'}</p><p class="gu-num" id="gu-num" role="timer"></p><p class="gu-som">Toque na tela para ligar o som</p>
      <div class="gu-ex">${trab ? '' : `<small>${p.vira ? 'Mesmo exercício' : 'A seguir' + (w.rot ? ': ' + esc(w.rot.toLowerCase()) : '')}</small>`}<h1>${esc(w.nome || '')}</h1><p>${esc(detalhe(w) || (trab ? '' : curtoT(w.t || w.seg)))}</p>${w.nota ? `<p class="gu-nt">${esc(w.nota)}</p>` : ''}</div>
      ${!trab && fz ? `<div class="gu-aj"><span>Anotado: <b id="gu-aj">${pl(fz.p.r, 'repetição', 'repetições')}</b></span><button type="button" data-gu="aj" data-k="-1" aria-label="Uma repetição a menos">−</button><button type="button" data-gu="aj" data-k="1" aria-label="Uma repetição a mais">+</button></div>` : ''}</main>
      <footer class="gu-bts">${nx ? `<p class="gu-px">Depois: ${nx.ex === w.ex && dp.tipo === 'rest' ? (dp.vira ? 'o outro lado' : 'descanso de ' + curtoT(dp.seg)) : esc(nx.nome) + (nx.r ? ', ' + esc(detalhe(nx)) : '')}</p>` : ''}<button type="button" class="gu-p" data-gu="${st.pausado ? 'continua' : 'pausa'}">${st.pausado ? 'Continuar' : 'Pausar'}</button>
      ${trab ? `<button type="button" data-gu="pronto">${p.r ? 'Pronto' : 'Encerrar'}</button><button type="button" data-gu="pula">Pular</button>` : `<button type="button" data-gu="mais15">+15 s</button><button type="button" data-gu="pula">Começar já</button>`}</footer>`);
    tela.classList.add(trab ? 'trab' : 'desc'); if (st.pausado) tela.classList.add('pausado'); numeros(Date.now());
  }
  function numeros(ag) {
    if (!tela || tela.dataset.modo !== 'indo') return; const ms = st.pausado ? st.resto : Math.max(0, st.fim - ag), s = Math.ceil(ms / 1000), el = document.querySelector('#gu-num'), txt = relogio(s), p = st.passos[st.i];
    if (el.textContent !== txt) { el.textContent = txt; el.style.setProperty('--c', txt.length); const falta = s + total(st.passos.slice(st.i + 1)); document.querySelector('#gu-res').textContent = 'Faltam ' + relogio(falta); tela.classList.toggle('final', !st.pausado && p.tipo === 'work' && s <= 10 && p.seg >= 30);
      if (p.tipo === 'work' && !st.pausado) { const uma = (q, f) => { const k = st.i + q; if (dito !== k) { dito = k; f(); } }; if (s <= 10 && s > 5 && p.seg >= 30) uma('fim', () => { vibra(120); fala('Dez segundos', 600); }); else if (p.seg >= 300 && s <= p.seg / 2 && s > p.seg / 2 - 5) uma('meio', () => fala('Metade do tempo')); } }
    tela.classList.toggle('mudo', pref().sino && !!ctx && ctx.state !== 'running');
  }

  // ---------- fim ----------
  const feitas = () => st.ordem.map(id => N.por('tb_serie', id)).filter(x => x && feita(x));
  // Parou no meio dos rounds avulsos: os que não foram feitos somem, e treino sem nenhum round também.
  function limpaAvulso() { if (!st.avulso) return; T.seriesDe(st.avulso).filter(x => !feita(x)).forEach(x => RT.tiraSerie(x.serie_id)); if (T.seriesDe(st.avulso).length) return; const s = N.por('tb_sessao', st.sid); if (st.nova && T.exDaSessao(st.sid).length < 2) { if (s) N.apagaArvore('tb_sessao', s); app().E.ui.trSessao = null; } else RT.tiraExercicio(st.avulso); }
  function termina() {
    const fs = feitas(), seg = fs.reduce((n, x) => n + (x.tempo_segundos || 0) * ((st.feitos[x.serie_id] || {p: {}}).p.lado ? 2 : 1), 0), dur = Math.max(0, Math.round((Date.now() - st.ini) / 60000)); limpaAvulso(); const s = N.por('tb_sessao', st.sid), tudo = !!s && !RT.pendentes(curto(RT.monta(s))); clearInterval(tick); tick = null; poe('', null); acesa(false);
    fala('Treino guiado concluído. Bom trabalho.', 2200); vibra([300, 100, 300, 100, 500]);
    const porEx = []; fs.forEach(x => { const q = porEx.find(y => y.se === x.sessao_exercicio_id); if (q) q.xs.push(x); else porEx.push({se: x.sessao_exercicio_id, xs: [x]}); });
    abre('fim', `${cab0('Feito')}<div class="gu-tot"><p><b>${fs.length}</b> ${fs.length === 1 ? 'série guardada' : 'séries guardadas'}</p>${seg ? `<p><b>${relogio(seg)}</b> de esforço</p>` : ''}<p><b>${dur}</b> min no total</p></div>
      <ul class="gu-bl">${porEx.map(q => { const id = (N.por('tb_sessao_exercicio', q.se) || {}).exercicio_id, med = RT.medida(id); return `<li><span><b>${esc(nomeEx(id))}</b><small>${q.xs.map(x => esc(RT.curto(RT.valores(x, med), med, un()))).join(' · ')}</small></span></li>`; }).join('')}</ul>
      <div class="gu-pe"><button type="button" class="btn pri" data-gu="${tudo ? 'concluir' : 'volta'}">${tudo ? 'Concluir treino' : 'Voltar ao treino'}</button>${tudo ? '<button type="button" class="btn" data-gu="volta">Ver ou corrigir as séries</button>' : ''}</div>`);
    st = null; ajuste = null; pinta0();
  }
  const pinta0 = () => { if (app()) app().render(true); };
  function noTreino(fim) { fecha(); cale(); const a = app(); if (fim) { a.E.ui.fim = true; a.E.ui.trAberto = ''; } if (a.E.tab !== 'treino') location.hash = 'treino'; else a.render(true); if (fim) setTimeout(() => { const f = document.querySelector('.trn-fim'); if (f) f.scrollIntoView({block: 'start'}); }, 60); }
  function querSair() {
    pausa(st, Date.now()); cala(); cale(); salva(); const n = feitas().length;
    abre('volta', `${cab0('Parar aqui?')}<p>${n ? (n === 1 ? '1 série já está guardada' : n + ' séries já estão guardadas') + ' no treino.' : 'Nenhuma série foi concluída ainda.'}${st.avulso ? ' Os rounds que faltam saem do treino.' : ' As que faltam continuam na tabela do treino.'}</p><div class="gu-pe"><button type="button" class="btn pri" data-gu="continua">Continuar treinando</button><button type="button" class="btn" data-gu="para">Parar</button></div>`);
  }

  // ---------- toques ----------
  function acao(k, b) {
    const ag = Date.now(); if (tela) ligaSom();
    switch (k) {
      case 'abre': return preparo(b.dataset.s);
      case 'rounds': return rounds();
      case 'fecha': return fecha();
      case 'testa': ligaSom(); if (ctx) setTimeout(() => { try { const l = []; sino(ctx.currentTime + 0.05, 2, l); } catch (e) {} }, 80); return fala('Round um. Valendo.', 1300);
      case 'pref': { const p = pref(), q = b.dataset.k; p[q] = !p[q]; poe('-prefs', p); b.setAttribute(b.hasAttribute('aria-checked') ? 'aria-checked' : 'aria-pressed', p[q]); if (q === 'voz' && !p.voz) cale(); if (q === 'sino') { cala(); agenda(); } return; }
      case 'modo': { const m = MODOS.find(x => x.id === b.dataset.k); Object.assign(cfg, {modo: m.id, n: m.n, t: m.t, d: m.d, ex: m.ex}); return pintaRounds(); }
      case 'r-mais': case 'r-menos': { mexe(b.dataset.k, k === 'r-mais' ? 1 : -1); const el = tela.querySelector('[data-gu="' + k + '"][data-k="' + b.dataset.k + '"]'); if (el) el.focus({preventScroll: true}); return; }
      case 'comeca': return comeca();
      case 'volta': return noTreino(false);
      case 'concluir': return noTreino(true);
    }
    if (!st) return;
    // Toque numa tela que ficou parada: primeiro acerta o que passou.
    if (tick && !st.pausado) { bate(); if (!st || !tick || st.pausado) return; }
    switch (k) {
      case 'pausa': pausa(st, ag); cala(); cale(); salva(); return pinta();
      case 'continua': continua(st, ag); return roda(false);
      case 'pronto': { const fs = encerra(st, ag); anota(fs); if (st.acabou) { cala(); return termina(); } return roda(true); }
      case 'pula': pula(st, ag); ajuste = null; if (st.acabou) { cala(); return termina(); } return roda(true);
      case 'mais15': if (st.pausado) st.resto += 15000; else st.fim += 15000; st.passos[st.i].seg += 15; cala(); agenda(); salva(); return numeros(ag);
      case 'aj': { const f = ajuste && st.feitos[ajuste], x = f && N.por('tb_serie', ajuste); if (!x) return; f.p.r = Math.max(1, Math.min(RT.LIM.repsMax, f.p.r + +b.dataset.k)); N.grava('tb_serie', Object.assign({}, x, {repeticoes: f.p.r})); salva(); document.querySelector('#gu-aj').textContent = pl(f.p.r, 'repetição', 'repetições'); return; }
      case 'fez': { const a = pergunta; pergunta = null; anota(responde(st, a, +b.dataset.k, ag)); if (st.acabou) return termina(); return roda(true); }
      case 'sair': return querSair();
      case 'para': { const n = feitas().length; limpaAvulso(); poe('', null); solta(); noTreino(false); if (n) app().toast(n === 1 ? '1 série guardada.' : n + ' séries guardadas.'); return; }
    }
  }
  document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-gu]'); if (b && !b.disabled) acao(b.dataset.gu, b); else if (tela && st && tela.contains(ev.target)) { ligaSom(); } });
  document.addEventListener('change', ev => { const el = ev.target; if (!tela || !cfg || !el.dataset) return; if (el.dataset.guB != null) { cfg.sim[+el.dataset.guB] = el.checked; pintaPreparo(); const n = document.getElementById(el.id); if (n) n.focus({preventScroll: true}); } else if (el.dataset.guC != null) { const v = C.leCarga(el.value, un(), null); if (v == null) delete cfg.cargas[el.dataset.guC]; else cfg.cargas[el.dataset.guC] = Math.max(0, Math.min(RT.LIM.cargaMax, v)); } else if (el.dataset.guEx != null) cfg.ex = el.value; });
  document.addEventListener('keydown', ev => { if (!tela || ev.key !== 'Escape') return; ev.preventDefault(); const m = tela.dataset.modo; if (m === 'preparo') fecha(); else if (m === 'indo') acao('sair'); else if (m === 'fim') noTreino(false); });
  document.addEventListener('visibilitychange', () => { if (!st) return; if (document.visibilityState === 'visible') { if (!st.pausado && tick) { ligaSom(); bate(); } acesa(!!st); } else if (!pergunta) salva(); });
  addEventListener('pagehide', () => { if (st && !pergunta) salva(); });

  // ---------- voltar depois que o app fechou ----------
  let espera = null;
  function retoma() {
    clearTimeout(espera); if (st || !app() || !N.logado || !N.uid) return; const g0 = le(''); if (!g0) return;
    const ag = Date.now(); if (g0.uid !== N.uid || g0.v !== 1 || ag - g0.visto > VALE) return poe('', null);
    if (g0.aba !== aba && ag - g0.visto < 8000) { espera = setTimeout(retoma, 8500); return; }                    // outra aba pode estar conduzindo este treino
    const s = N.por('tb_sessao', g0.sid); if (!s) { if (N.estado.baixou) poe('', null); return; } if (s.concluida_em) return poe('', null);
    fecha(); st = g0;      // as séries já estão guardadas desde a hora em que acabaram: marcar de novo aqui desfaria o que a pessoa desmarcou, nesta tela ou em outro aparelho
    Object.assign(app().E.ui, {trSessao: st.sid, trDia: hoje(), treinoSel: null}); if (st.pausado) { ult = ag; ligaSom(); pinta(); acesa(true); tick = setInterval(bate, 200); return; }
    if (!volto(st.visto, ag)) roda(false);
  }
  N.ouvir(t => { if (t === 'auth') { solta(); fecha(); setTimeout(retoma, 0); } else if (t === 'dados' && !st) setTimeout(retoma, 0); });
  const liga = setInterval(() => { if (app() && N.logado) { clearInterval(liga); retoma(); } }, 150); setTimeout(() => clearInterval(liga), 60000);

  // ---------- encaixe na tela de treino ----------
  const botaoRounds = () => RT.pronto() ? `<button type="button" class="btn gu-r" data-gu="rounds">${IC.luva}Cronômetro de rounds</button>` : '';
  // Treino inteiro por tempo: o botão fica sempre no topo. No meio da musculação, só quando chega a vez de um exercício por tempo.
  function entrada(e, cx) {
    if (!RT.pronto() || !e || e.sessao.concluida_em || !cx.hj) return ''; if (!e.itens.length) return botaoRounds(); if (!e.itens.some(it => porTempo(it) && RT.pendente(it))) return '';
    const dor = dores(e), b = separa(blocos(e), dor), vez = RT.retoma(semDor(e, dor)), at = vez && b.blocos.find(q => q.itens.includes(vez.it)); if (b.blocos.every(q => q.dor) || (!b.inteiro && !at)) return '';      // só o que dói: não há o que guiar
    const nomes = b.inteiro ? 'O celular conduz e marca as séries' : at.itens.map(it => nomeEx(it.se.exercicio_id)).join(' e ') + ', sem tocar no celular';
    return `<button type="button" class="gu-ent" data-gu="abre" data-s="${esc(e.sessao.sessao_id)}">${IC.play}<span><b>${e.itens.some(it => it.series.some(feita)) ? 'Continuar guiado' : 'Treino guiado'}</b><small>${esc(nomes)}</small></span></button>`;
  }
  Object.assign(g.GU, {entrada, botaoRounds, _st: () => st});
})(typeof window !== 'undefined' ? window : globalThis);
