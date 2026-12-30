// Regras da tela de treino (RT), sem nada de tela: como cada exercício é medido, o que prever na próxima série, a ordem das superséries,
// mexer nos exercícios sem perder série feita, pausa e horário, e comparar o treino feito com a rotina.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, {kg, num, arred} = U, feita = T.feita;
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0;
  const LIM = {cargaMax: 999, repsMax: 1000, series: 30, tempoMax: 86400, distMax: 500000, exercicios: 40, emCursoH: 6, esquecidoH: 3, durMax: 299};
  const PADRAO_P = {unidade: 'kg', descanso_padrao_segundos: 90, ultima_vez: 'qualquer', aquecimento: []};
  const prefs = () => g.AJ && g.AJ.treino ? g.AJ.treino.ler() : g.CALC ? g.CALC.normaliza({}) : PADRAO_P;
  // O banco da conta já tem os campos novos do treino? Eles chegam num pacote só, e esta é uma das tabelas dele. Na demonstração, sempre.
  const pronto = () => N.tem('tb_treino_serie');
  // Campo novo só viaja quando tem valor ou quando a linha já o conhece: assim a gravação entra também num banco que ainda não mudou.
  const com = (o, extra) => { const r = Object.assign({}, o); Object.keys(extra).forEach(k => { if (extra[k] != null || k in r) r[k] = extra[k]; }); return r; };

  // ---------- como o exercício é medido ----------
  const M = (id, nome, c, r, t, m) => ({id, nome, c: !!c, r: !!r, t: !!t, m: !!m});
  const MEDIDAS = {carga_reps: M('carga_reps', 'Carga e repetições', 1, 1), corpo_reps: M('corpo_reps', 'Peso do corpo', 0, 1), corpo_lastro: M('corpo_lastro', 'Peso do corpo com carga extra', 1, 1), corpo_ajuda: M('corpo_ajuda', 'Peso do corpo com ajuda', 1, 1),
    tempo: M('tempo', 'Tempo', 0, 0, 1), tempo_carga: M('tempo_carga', 'Tempo com carga', 1, 0, 1), distancia_tempo: M('distancia_tempo', 'Distância e tempo', 0, 0, 1, 1), distancia_carga: M('distancia_carga', 'Distância com carga', 1, 0, 0, 1)};
  const linhaEx = id => (g.CAT ? g.CAT.linha(id) : N.por('tb_exercicio', id)) || {};      // vale também para a variação do dia que ainda não entrou na conta
  const doCatalogo = id => (g.CAT && g.CAT.doExercicio(id)) || {};
  // Vale o que está gravado no exercício, depois o catálogo; sem os dois, o nome e o equipamento.
  function medida(exId) {
    const ex = linhaEx(exId), corpo = ex.tipo_equipamento_id === 'peso_corporal', novo = pronto();
    const id = novo && (MEDIDAS[ex.tipo_registro_id] ? ex.tipo_registro_id : corpo && /^prancha\b/i.test(ex.nome || '') ? 'tempo' : doCatalogo(exId).registro);
    if (MEDIDAS[id] && !(id === 'corpo_reps' && !ex.tipo_registro_id) && !(id === 'carga_reps' && corpo)) return MEDIDAS[id];
    if (!corpo) return MEDIDAS.carga_reps;
    const comPeso = N.de('tb_sessao_exercicio', 'exercicio_id', exId).some(se => T.seriesDe(se.sessao_exercicio_id).some(x => feita(x) && +x.carga_kg > 0));
    return MEDIDAS[comPeso || !novo ? 'corpo_lastro' : 'corpo_reps'];      // quem já põe peso na barra fixa continua vendo o campo de carga
  }
  // Antes de existir o campo de tempo, os segundos da prancha eram anotados como repetições.
  const segDe = x => +x.tempo_segundos || (x.distancia_m ? 0 : x.repeticoes) || 0;
  const equipDe = ex => (ex && N.por('tb_tipo_equipamento', ex.tipo_equipamento_id)) || null;
  // Conta com carga feita na unidade da pessoa: em libras, somar ou arredondar quilos dá um peso que não existe na academia.
  // f recebe a carga e o passo do aparelho nessa unidade. A resposta volta em quilos.
  function naEscala(c, b, f) { const p = prefs(), lb = !!g.CALC && p.unidade === 'lb', r = lb ? f(g.CALC.deKg(c, 'lb'), g.CALC.passo(b.equip, p), true) : f(c, b.passo > 0 ? b.passo : 0, false); return lb ? g.CALC.paraKg(r, 'lb') : Math.round(r * 100) / 100; }
  // Um degrau acima (1) ou abaixo (-1). Em libras cai sempre num múltiplo do passo, como as outras sugestões.
  const degrau = (v, s, lb, d) => Math.max(0, lb ? (d > 0 ? Math.floor(v / s + 1e-6) + 1 : Math.ceil(v / s - 1e-6) - 1) * s : v + d * s);
  const umDegrau = (c, b, d, padrao) => naEscala(c, b, (v, s, lb) => degrau(v, s || (lb ? 2 * padrao : padrao), lb, d));
  // Com anilhas, o peso leve não fica abaixo da barra vazia, a não ser que a série já esteja nela.
  function naoMenosQueABarra(c, b, teto) { const nome = {barra: 'barra_kg', smith: 'smith_kg', maquina_anilha: 'maquina_anilha_kg'}[b.equip && b.equip.tipo_equipamento_id], v = nome ? naEscala(+prefs()[nome] || 0, b, (x, s) => arred(x, s || 1)) : 0; return c < v && v < teto ? v : c; }
  // Peso do corpo e elástico não têm degrau próprio. O que se prende no cinto ou se segura são anilhas: 2,5 kg ou 5 lb, como no treinador.
  // Na ajuda vale o degrau da máquina, 5 kg ou 10 lb.
  const passoSolto = med => med.id === 'corpo_ajuda' ? 5 : /^corpo_|^(tempo|distancia)_carga$/.test(med.id) ? 2.5 : 0;
  // Passo dos botões de carga, na unidade da pessoa.
  function passoCarga(ex, p) { const eq = equipDe(ex); if (g.CALC && eq && +eq.incremento_kg > 0) return g.CALC.passo(eq, p); return eq ? 1 : 2.5; }

  // ---------- tempo e distância na tela ----------
  const tempoTxt = s => s == null ? '' : s < 60 ? String(s) : s < 3600 ? U.seg2(s) : Math.floor(s / 3600) + ':' + U.pad(Math.floor(s % 3600 / 60)) + ':' + U.pad(Math.floor(s % 60));
  const tempoUn = s => s == null ? '' : s < 60 ? s + ' s' : tempoTxt(s) + (s < 3600 ? ' min' : ' h');
  // Aceita "90" (segundos), "1:30", "1,30" (o teclado de números do iPhone não tem dois-pontos) e "1:05:00".
  function leTempo(t) {
    const p = String(t == null ? '' : t).trim().split(/[:.,]/); if (!p.length || p.length > 3 || p.some(x => !/^\d+$/.test(x))) return null;
    if (p.length > 1 && p[p.length - 1].length === 1) p[p.length - 1] += '0';
    if (p.slice(1).some(x => +x > 59)) return null;
    return p.reduce((a, x) => a * 60 + +x, 0);
  }
  const distTxt = m => m == null ? '' : m < 1000 ? kg(m) + ' m' : num(m / 1000, m % 100 ? 2 : 1) + ' km';

  // ---------- séries ----------
  const TIPOS = [['trabalho', 'Trabalho', 'Série normal.'], ['aquecimento', 'Aquecimento', 'Não conta volume nem recorde.'], ['falha', 'Até a falha', 'Sem nenhuma repetição de sobra.'], ['drop', 'Drop', 'Menos carga, sem descanso antes.']];
  const aquec = x => x.tipo_serie_id === 'aquecimento', drop = x => x.tipo_serie_id === 'drop';
  const serieNova = (seid, ordem, extra) => Object.assign({serie_id: U.uuid(), sessao_exercicio_id: seid, ordem, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, rir: null, concluida_em: null}, extra);
  // Séries que contam: o aquecimento fica fora do placar.
  const conta = it => { const w = it.series.filter(x => !aquec(x)); return {f: w.filter(feita).length, n: w.length}; };
  // A série da vez no exercício: a primeira por fazer. Aquecimento que ficou para trás depois de a série de trabalho sair não volta.
  function pendente(it) { const comecou = it.series.some(x => feita(x) && !aquec(x)); return it.series.find(x => !feita(x) && !(comecou && aquec(x))) || null; }
  const pendentes = e => e.itens.reduce((n, it) => { const c = conta(it); return n + c.n - c.f; }, 0);
  // Número que a pessoa vê: aquecimento é A, drop é D, e as outras contam 1, 2, 3.
  function rotuloSerie(it, j) { const x = it.series[j]; if (aquec(x)) return 'A'; if (drop(x)) return 'D'; return String(it.series.slice(0, j + 1).filter(y => !aquec(y) && !drop(y)).length); }

  // ---------- superséries ----------
  const grupoDe = (e, it) => it.se.grupo_superserie == null ? [it] : e.itens.filter(y => y.se.grupo_superserie === it.se.grupo_superserie);
  const voltas = it => it.series.filter(x => feita(x) && !aquec(x) && !drop(x)).length;
  function noGrupo(e, it) { const g2 = grupoDe(e, it).filter(pendente); return g2.reduce((a, y) => !a || voltas(y) < voltas(a) ? y : a, null); }
  // O que vem depois de uma série feita: {it, x, descansa}. Drop vem colado; na supersérie os exercícios se alternam e só se descansa no fim da volta.
  function seguinte(e, it, x) {
    const k = it.series.findIndex(y => y.serie_id === x.serie_id), nx = it.series[k + 1];
    if (nx && drop(nx) && !feita(nx)) return {it, x: nx, descansa: false};
    if (grupoDe(e, it).length > 1) { const a = noGrupo(e, it); if (a) return {it: a, x: pendente(a), descansa: a === it || voltas(a) >= voltas(it)}; }
    if (pendente(it)) return {it, x: pendente(it), descansa: true};
    const i = e.itens.indexOf(it), prox = e.itens.slice(i + 1).concat(e.itens.slice(0, i)).find(pendente); if (!prox) return null;
    const a = noGrupo(e, prox); return {it: a, x: pendente(a), descansa: true};
  }
  // De onde continuar ao abrir a tela: depois da última série marcada ou, sem nenhuma, do começo.
  function retoma(e) {
    let u = null; e.itens.forEach(it => it.series.forEach(x => { if (feita(x) && (!u || x.concluida_em > u.x.concluida_em || (x.concluida_em === u.x.concluida_em && it === u.it))) u = {it, x}; }));
    if (u) return seguinte(e, u.it, u.x);
    const p = e.itens.find(pendente); return p ? {it: p, x: pendente(p), descansa: false} : null;
  }
  const descansoDe = (it, x) => { const d = it.te.descanso_segundos || prefs().descanso_padrao_segundos; return aquec(x) ? Math.min(60, d) : d; };

  // ---------- o que fazer hoje no exercício ----------
  const mediana = xs => { const o = xs.slice().sort((a, b) => a - b); return o.length ? o[Math.floor(o.length / 2)] : null; };
  // Os textos do treinador saem em quilos: aqui passam para a unidade da pessoa, com a carga sugerida que existe na academia dela.
  function naUnidade(txt, p, de, para) {
    if (!g.CALC || p.unidade !== 'lb') return txt;
    return String(txt).replace(/(\d{1,3}(?:\.\d{3})+|\d+)(,\d+)? kg/g, (_, a, b) => { const v = parseFloat(a.replace(/\./g, '') + (b || '').replace(',', '.')); return g.CALC.txtUn(de != null && Math.abs(v - de) < 0.006 ? para : v, 'lb'); });
  }
  const sessoesDe = (exId, antes, serve) => T.historico(exId, antes).map(h => ({data: h.data, deload: h.deload, segura: h.segura, series: h.series.filter(x => !drop(x) && serve(x))})).filter(h => h.series.length);
  function alvosDe(te) { return te && te.treino_exercicio_id && !te.semAlvos ? N.de('tb_treino_serie', 'treino_exercicio_id', te.treino_exercicio_id).slice().sort(cmp('ordem')) : []; }
  function dica(it, d, tid) {
    const exId = it.se.exercicio_id, ex = linhaEx(exId), med = medida(exId), eq = equipDe(ex), p = prefs(), dia = it.dia || {}, te = aqui(it.te0 || it.te, exId, dia), outro = te.treino_exercicio_id && te.exercicio_id !== exId, solto = eq && !(+eq.incremento_kg > 0) ? passoSolto(med) : 0,
      base = {med, alvos: outro ? alvosDe(te).map(a => Object.assign({}, a, {carga_kg: null})) : alvosDe(te), passo: solto || (eq ? +eq.incremento_kg : 2.5), solto: solto > 0, equip: solto ? Object.assign({}, eq, {incremento_kg: solto}) : eq, porLado: !!(eq && eq.carga_por_lado)};
    const f = outro ? null : passo(te, d); let px;
    if (med.r && med.id !== 'corpo_ajuda') {
      px = T.proxima(te, d, exId, dia);
      const ref = px.ultima ? mediana(px.ultima.series.map(x => +x.carga_kg || 0)) : null, c0 = px.carga, deLa = c => !!g.LU && g.LU.temPeso(dia.lugar, eq && eq.tipo_equipamento_id, c);      // peso marcado no lugar já é o certo: arredondar para o degrau da unidade daria um que não existe lá
      if (g.CALC && c0 != null && !deLa(c0)) px.carga = g.CALC.sugerida(c0, eq, p, ref);
      if (g.CALC && px.cargas) px.cargas = px.cargas.map((c, k) => deLa(c) ? c : g.CALC.sugerida(c, eq, p, +px.ultima.series[k].carga_kg || 0));
      px.texto = naUnidade(px.texto, p, c0, px.carga);
      if (!med.c || (med.id === 'corpo_lastro' && !(px.carga > 0))) { px.carga = 0; px.texto = px.tipo === 'primeira' ? 'Faça até ' + te.repeticoes_max + ' repetições, com ' + px.sobra + ' de sobra.' : px.texto.replace(/Mantenha 0 kg e (.)/, (_, l) => l.toUpperCase()); px.titulo = px.titulo.replace('Mesma carga, mais', 'Mais').replace('Mesma carga', 'Feche a faixa'); }
      px.aquecimento = g.CALC && med.id === 'carga_reps' && px.carga > 0 ? g.CALC.aquecimento(px.carga, eq, p) : [];
      px.mostraAq = !!(ex.eh_composto && te.ordem === 1);
    } else if (f) { base.alvos = alvosDoPasso(f, dia.deload); px = peloPasso(f, dia, ex.exercicio_id); }
    else px = comoHoje(ex, d, dia, med, med.r ? ajuda(it.te, d, exId, base) : med.t && !med.m ? porTempo(d, exId, med, base) : porDistancia(d, exId, med, base));
    if (g.LU && dia.lugar && med.id === 'carga_reps') px = g.LU.limita(Object.assign(px, {med}), te, (g.LU.itemDe(exId)).equip, dia.lugar, p);
    // "Última vez" segue o ajuste da pessoa: em qualquer treino ou só nesta rotina.
    if (g.CALC && p.ultima_vez === 'rotina' && tid) { const u = g.CALC.ultimaVez(exId, tid, d, 'rotina'); if (u) { const s = u.series.filter(x => !drop(x) && (med.r ? x.repeticoes > 0 : true)); if (s.length) px.ultima = {data: u.data, series: s}; } }
    return Object.assign(px, base);
  }
  // ---------- corrida e fôlego: por passos, não por segundos ----------
  // A rotina guarda o começo ("7 × 1 min") e nunca muda sozinha: o passo de hoje sai do histórico, sempre refeito. Só contam os treinos do mesmo exercício com o mesmo começo,
  // para o aquecimento, a corrida leve e a longa não se misturarem. Fora dos programas, a corrida contínua sobe perto de 10% a cada 3 treinos e o número de rounds e tiros fica o da pessoa.
  function trilha(te) {
    const exId = te && te.treino_exercicio_id && te.exercicio_id; if (!exId || !g.CAT || !g.PRG || !g.CAT.folego(exId)) return null; const med = medida(exId); if (!med.t || med.m || med.c) return null;
    const as = alvosDe(te), s = as.length && as[0].tempo_segundos; if (!(s > 0) || as.some(a => a.tempo_segundos !== s || aquec(a) || drop(a))) return null;
    const aq = g.PRG.ehAquecimento(te.observacao), n = as.length, a = g.PRG.avanco(doCatalogo(exId).id, n, s, te.observacao, te.grupo_superserie), um = {n, s, d: null};
    return {chave: n + 'x' + s + (aq ? ' aq' : ''), aq, vezes: a ? a.vezes : 3, passos: a ? a.passos : n === 1 && !aq && s >= 300 && te.grupo_superserie == null ? sozinha(um) : [um]};
  }
  function sozinha(p) { const out = [p], teto = Math.min(p.s * 2, 3600); for (let s = p.s; ;) { s = arred(s * 1.1, 60) > s ? arred(s * 1.1, 60) : s + 60; if (s > teto) return out; out.push({n: 1, s, d: null}); } }
  // Completou: séries do tempo pedido (com 5% de folga no cronômetro) que somam o total. Correr 20 direto vale por 2 de 10.
  const cumpre = (h, p, folga = 0.95) => { const min = p.s * folga; return h.series.map(segDe).filter(s => s >= min).reduce((a, s) => a + s, 0) >= p.n * min; };
  // Quem já fez, sem folga, o passo seguinte passa direto para ele. Para a semana mais leve ninguém pula.
  const maior = (a, b) => a.s > b.s || a.n * a.s > b.n * b.s;
  function passo(te, d) {
    const t = trilha(te); if (!t || linhaEx(te.exercicio_id).progressao_desligada) return null;
    const vistos = {}, minha = id => { if (!id) return false; if (!(id in vistos)) { const x = N.por('tb_treino_exercicio', id), y = x && trilha(x); vistos[id] = !!y && y.chave === t.chave; } return vistos[id]; };
    const hs = T.historico(te.exercicio_id, d).filter(h => minha(h.te)), fim = t.passos.length - 1; let k = 0, c = 0, ant = null, o = {};
    // Voltar de uma pausa desce um passo a cada faixa de T.R.retorno (21, 42 e 84 dias); com 180 dias ou mais, recomeça.
    const recua = ate => { const dias = ant ? U.diasEntre(ant, ate) : 0, r = T.R.retorno.find(x => dias >= x[0]); if (r) { k = r === T.R.retorno[0] ? 0 : Math.max(0, k - r[1] / 10); c = 0; } return r ? dias : 0; };
    hs.forEach(h => { recua(h.data); ant = h.data; if (h.deload) return; const k0 = k, ok = cumpre(h, t.passos[k]);
      if (ok) { let pulou = false; while (k < fim && maior(t.passos[k + 1], t.passos[k]) && cumpre(h, t.passos[k + 1], 1)) { k++; pulou = true; } c = pulou ? 1 : c + 1; if (c >= t.vezes && k < fim) { k++; c = 0; } }
      o = {falhou: !ok, subiu: k > k0}; });
    const volta = recua(d);
    return {aq: t.aq, vezes: t.vezes, passos: t.passos, k, c, p: t.passos[k], prox: t.passos[k + 1] || null, volta, falhou: !!o.falhou && !volta, subiu: !!o.subiu && !volta, ultima: hs[hs.length - 1] || null};
  }
  // Semana leve: metade das séries ou, na corrida contínua, dois terços do tempo.
  const doDia = (p, leve) => !leve ? p : p.n > 1 ? {n: metade(p.n), s: p.s, d: p.d} : {n: 1, s: p.s >= 300 ? arred(p.s * 2 / 3, 60) : p.s, d: p.d};
  const alvosDoPasso = (f, leve) => { const p = doDia(f.p, leve); return Array.from({length: p.n}, () => ({tipo_serie_id: 'trabalho', tempo_segundos: p.s})); };
  function peloPasso(f, dia, exId) {
    dia = T.doExercicio(dia, exId);
    const txt = g.PRG.passoTxt, p = doDia(f.p, dia.deload), n = f.passos.length, falta = f.vezes - f.c, hoje = 'Hoje: ' + txt(p) + '. ', px = {tipo: 'manter', exato: true, carga: null, tempo: p.s, ultima: f.ultima};
    const segue = f.prox ? (falta === 1 ? 'Completando, o próximo treino passa para ' : 'Faltam ' + falta + ' treinos completos para passar para ') + txt(f.prox) + '.' : '';
    const diz = f.aq ? ['Aquecimento', txt(p) + ' em ritmo leve. Este tempo não aumenta.'] : dia.deload ? ['Semana leve', hoje + 'Sem buscar mais do que isso.'] : f.volta ? ['De volta', f.volta + ' dias sem este treino. ' + hoje + 'Se estiver pesado, pare antes.'] : dia.segura ? ['Segure hoje', hoje + 'Vá mais devagar e pare se precisar.']
      : n < 2 ? ['Mesmo tempo', hoje + (p.n > 1 ? 'Busque o mesmo ritmo da primeira à última.' : 'Mantenha o ritmo do começo ao fim.')] : f.falhou ? ['Repita o passo ' + (f.k + 1) + ' de ' + n, hoje + 'Da última vez não deu para completar, e repetir é normal. ' + segue]
      : !f.prox ? ['Último passo', hoje + 'Você chegou ao tempo final. Mantenha, ou escolha um programa mais longo.'] : [(f.subiu ? 'Subiu: passo ' : 'Passo ') + (f.k + 1) + ' de ' + n, hoje + segue];
    if (f.subiu && !dia.deload && !dia.segura) px.tipo = 'subir'; if (!f.ultima) px.tipo = 'primeira'; return Object.assign(px, {titulo: diz[0], texto: diz[1].trim()});
  }
  // Quantas séries a rotina pede neste dia.
  const quantas = (te, d, leve) => { const f = passo(te, d), n = f ? f.p.n : te.series_alvo; return leve ? metade(n) : n; };
  // Segundos de uma série, para estimar a duração do treino.
  const segSerie = (it, d) => { const f = it.te0 && it.te0.exercicio_id === it.se.exercicio_id && passo(it.te0, d); return f ? doDia(f.p, (it.dia || {}).deload).s : 40; };
  // Ajuda, tempo e distância: semana leve, dia ruim, volta de pausa e progressão desligada repetem os números da última vez.
  function comoHoje(ex, d, dia, med, px) {
    dia = T.doExercicio(dia, ex.exercicio_id);
    const u = px.ultima; if (!u) return ex.progressao_desligada ? Object.assign(px, {tipo: 'manual', titulo: 'Sem sugestão', texto: 'A progressão automática está desligada neste exercício: os números são seus.'}) : px;
    const pausa = T.retorno(ex.exercicio_id, d), off = ex.progressao_desligada; if (!off && !pausa && !dia.deload && (!dia.segura || px.tipo === 'reduzir')) return px;
    const corte = !off && pausa ? 1 - pausa.pct / 100 : 1, menor = f => Math.min.apply(null, u.series.map(f)), o = {tipo: off ? 'manual' : 'manter', menos: false, folga: off ? 0 : 1, carga: med.c ? mediana(u.series.map(x => +x.carga_kg || 0)) : null};
    if (med.t) o.tempo = med.m ? u.series[0].tempo_segundos || null : Math.max(5, arred(menor(segDe) * corte, 5)); if (med.m) o.dist = Math.max(5, arred(menor(x => +x.distancia_m) * corte, 5));
    return Object.assign(px, o, off ? {titulo: 'Última vez', texto: 'A progressão automática está desligada neste exercício. Os números são os da última vez.'}
      : pausa ? {titulo: 'De volta', texto: pausa.dias + ' dias sem este exercício. Comece ' + (med.r ? 'com a mesma ajuda e pare antes do limite.' : 'com ' + pausa.pct + '% a menos e suba nos próximos treinos.')}
      : dia.deload ? {titulo: 'Semana leve', texto: 'Metade das séries, sem buscar mais do que na última vez.'} : {titulo: 'Segure hoje', texto: 'Repita a última vez, sem forçar. A progressão volta no próximo treino.'});
  }
  // Barra fixa e paralela na máquina que ajuda: evoluir é precisar de menos ajuda.
  function ajuda(te, d, exId, b) {
    const mn = te.repeticoes_min, mx = te.repeticoes_max, baixa = h => h.series.some(x => x.repeticoes < mn), todas = sessoesDe(exId, d, x => x.repeticoes > 0), servem = todas.filter(h => !h.deload && !(h.segura && baixa(h)));
    const h = servem.length ? servem : todas, u = h[h.length - 1] || null, antes = h[h.length - 2], p = prefs(), un = c => g.CALC ? g.CALC.txtUn(c, p.unidade) : kg(c) + ' kg';
    if (!u) return {tipo: 'primeira', carga: null, ultima: null, titulo: 'Primeira vez', texto: 'Ache a ajuda que permite ' + mx + ' repetições com ' + te.rir_alvo + ' de sobra. Quanto menos ajuda, melhor.'};
    const ref = mediana(u.series.map(x => +x.carga_kg || 0)), topo = u.series.length >= te.series_alvo && u.series.every(x => x.repeticoes >= mx), abaixo = baixa(u);
    if (topo && ref > 0) { const c = umDegrau(ref, b, -1, 5); return {tipo: 'subir', menos: true, carga: c, ultima: u, titulo: 'Menos ajuda', texto: 'Você fechou ' + u.series.length + '×' + mx + ' com ' + un(ref) + ' de ajuda. Hoje: ' + un(c) + '.'}; }
    if (topo) return {tipo: 'subir', carga: 0, ultima: u, titulo: 'Sem ajuda', texto: 'Você já fecha a faixa sem ajuda: busque 1 a 2 repetições a mais por série.'};
    if (abaixo && antes && baixa(antes) && mediana(antes.series.map(x => +x.carga_kg || 0)) <= ref) { const c = umDegrau(ref, b, 1, 5); return {tipo: 'reduzir', carga: c, ultima: u, titulo: 'Mais ajuda', texto: 'Duas sessões seguidas abaixo de ' + mn + ' repetições. Hoje: ' + un(c) + ' de ajuda, para voltar à faixa.'}; }
    return {tipo: 'manter', carga: ref, ultima: u, titulo: abaixo ? 'Mesma ajuda' : 'Mesma ajuda, mais repetições', texto: 'Mantenha ' + un(ref) + ' de ajuda e ' + (abaixo ? 'feche pelo menos ' + mn + ' em todas.' : 'busque ' + Math.min(mx, Math.min.apply(null, u.series.map(x => x.repeticoes)) + 1) + ' ou mais em todas as séries.')};
  }
  function porTempo(d, exId, med, b) {
    const h = sessoesDe(exId, d, x => segDe(x) > 0), u = h[h.length - 1] || null, a = b.alvos.find(x => !aquec(x)) || {}, p = prefs();
    // Fôlego fora da rotina (treino livre, exercício somado ou trocado hoje) não ganha 5 segundos por treino: repete o tempo.
    if (u && !med.c && g.CAT && g.CAT.folego(exId)) return {tipo: 'manter', exato: true, carga: null, tempo: a.tempo_segundos || segDe(u.series[0]), ultima: u, titulo: 'Mesmo tempo', texto: 'Hoje: ' + tempoUn(a.tempo_segundos || segDe(u.series[0])) + '. Mude o tempo se quiser ir além.'};
    if (!u) return {tipo: 'primeira', carga: a.carga_kg != null ? +a.carga_kg : null, tempo: a.tempo_segundos || 30, ultima: null, titulo: 'Primeira vez', texto: 'Comece com ' + tempoUn(a.tempo_segundos || 30) + ' bem feitos' + (med.c ? ' numa carga que deixe segurar até o fim.' : '. O cronômetro ajuda a contar.')};
    const menor = Math.min.apply(null, u.series.map(segDe)), ref = mediana(u.series.map(x => +x.carga_kg || 0));
    if (med.c && ref > 0 && menor >= 60) { const c = umDegrau(ref, b, 1, 2.5); return {tipo: 'subir', carga: c, tempo: 30, ultima: u, titulo: 'Suba a carga', texto: 'Você segurou ' + tempoUn(menor) + ' em todas. Hoje: ' + (g.CALC ? g.CALC.txtUn(c, p.unidade) : kg(c) + ' kg') + ' por pelo menos 30 s.'}; }
    return {tipo: 'manter', carga: med.c ? ref : null, tempo: menor + 5, ultima: u, titulo: 'Mais 5 segundos', texto: 'Segure ' + tempoUn(menor + 5) + ' ou mais em todas as séries' + (med.c ? ', com a mesma carga.' : '.')};
  }
  function porDistancia(d, exId, med, b) {
    const h = sessoesDe(exId, d, x => +x.distancia_m > 0), u = h[h.length - 1] || null, a = b.alvos.find(x => !aquec(x)) || {}, p = prefs();
    if (!u) return {tipo: 'primeira', carga: a.carga_kg != null ? +a.carga_kg : null, dist: a.distancia_m != null ? +a.distancia_m : med.c ? 20 : null, tempo: a.tempo_segundos || null, ultima: null, titulo: 'Primeira vez', texto: med.c ? 'Ache a carga que permite andar a distância toda sem parar.' : 'Anote a distância e o tempo: a próxima vez já vem com os de hoje.'};
    const menor = Math.min.apply(null, u.series.map(x => +x.distancia_m)), ref = mediana(u.series.map(x => +x.carga_kg || 0));
    if (!med.c) { const x = u.series[0]; return {tipo: 'manter', carga: null, dist: +x.distancia_m, tempo: x.tempo_segundos || null, ultima: u, titulo: 'Mesma distância, menos tempo', texto: 'Repita ' + distTxt(+x.distancia_m) + (x.tempo_segundos ? ' em menos de ' + tempoUn(x.tempo_segundos) : '') + ' ou vá um pouco mais longe.'}; }
    if (menor >= 40) { const c = umDegrau(ref, b, 1, 2.5); return {tipo: 'subir', carga: c, dist: 20, ultima: u, titulo: 'Suba a carga', texto: 'Você andou ' + distTxt(menor) + ' em todas. Hoje: ' + (g.CALC ? g.CALC.txtUn(c, p.unidade) : kg(c) + ' kg') + ' por pelo menos 20 m.'}; }
    return {tipo: 'manter', carga: ref, dist: menor + 5, ultima: u, titulo: 'Mais 5 metros', texto: 'Mesma carga, ' + distTxt(menor + 5) + ' ou mais em todas as séries.'};
  }

  // Alvo da rotina para esta série: a linha de mesma posição entre as do mesmo tipo (some se a pessoa fez mais séries que o planejado).
  function alvoDe(it, j, px) { const as = px.alvos || [], t = it.series[j].tipo_serie_id || 'trabalho', mesmo = x => (x.tipo_serie_id || 'trabalho') === t; if (!as.length) return null; return as.filter(mesmo)[it.series.slice(0, j).filter(mesmo).length] || null; }
  const faixaTxt = a => !a ? '' : a.repeticoes_max ? (a.repeticoes_min && a.repeticoes_min !== a.repeticoes_max ? a.repeticoes_min + '–' : '') + a.repeticoes_max + ' reps' : a.tempo_segundos ? tempoUn(a.tempo_segundos) : a.distancia_m ? distTxt(+a.distancia_m) : '';
  // ---------- valores que a série já traz preenchidos ----------
  // Carga do treinador (ou a que a pessoa já usou hoje) e as repetições, o tempo ou a distância que fazem sentido com ela.
  function previsto(it, j, px) {
    const te = it.te, x = it.series[j], med = px.med || MEDIDAS.carga_reps, alvo = alvoDe(it, j, px), mn = alvo && alvo.repeticoes_min || te.repeticoes_min, mx = alvo && alvo.repeticoes_max || Math.max(mn, te.repeticoes_max);
    // Referência é só a última série normal feita hoje: aquecimento e drop têm carga menor de propósito e não dizem nada sobre a próxima.
    const normais = it.series.slice(0, j).filter(y => !aquec(y) && !drop(y)), k = normais.length, i = normais.map(feita).lastIndexOf(true), antes = normais[i], aq = aquec(x), o = {};
    let c = x.carga_kg != null ? +x.carga_kg : null;
    if (c == null && (aq || drop(x)) && alvo && alvo.carga_kg != null) c = +alvo.carga_kg;
    if (c == null && aq) c = px.carga > 0 ? naoMenosQueABarra(naEscala(px.carga, px, (v, s) => arred(v * 0.5, s || 1)), px, px.carga) : px.carga;
    // Drop: um degrau abaixo da série logo antes dele, feita ou não. Na barra com ajuda, ficar mais leve é ter mais ajuda.
    if (c == null && drop(x)) {
      const l = it.series.slice(0, j).map((y, n) => aquec(y) ? -1 : n).reduce((a, n) => Math.max(a, n), -1), de = l < 0 ? px.carga : previsto(it, l, px).c;
      if (med.id === 'corpo_ajuda') c = de == null ? de : Math.min(LIM.cargaMax, naEscala(de, px, (v, s, lb) => Math.max(degrau(v, s || 1, lb || px.solto, 1), arred(v * 1.2, s || 1))));
      else c = de > 0 ? naoMenosQueABarra(naEscala(de, px, (v, s, lb) => s ? Math.min(degrau(v, s, lb || px.solto, -1), arred(v * 0.8, s)) : arred(v * 0.8, 1)), px, de) : de;
    }
    const u = px.ultima, uj = u && u.series[Math.min(k, u.series.length - 1)], manual = px.tipo === 'manual' && !!u;
    // Progressão desligada: cada série repete a dela, a não ser que hoje a pessoa já esteja usando outra carga.
    if (c == null && manual && uj.carga_kg != null && (!antes || antes.carga_kg == null || +antes.carga_kg === (+(u.series[Math.min(i, u.series.length - 1)] || {}).carga_kg || 0))) c = +uj.carga_kg;
    // Carga diferente em cada série: vale a da posição. Se hoje a pessoa mudou a anterior, a diferença acompanha, sem achatar a subida.
    if (c == null && px.cargas && px.cargas.length) {
      const da = n => px.cargas[Math.min(n, px.cargas.length - 1)], un = n => prefs().unidade === 'lb' && g.CALC ? g.CALC.deKg(n, 'lb') : n;
      c = antes && antes.carga_kg != null && +antes.carga_kg !== da(i) ? naEscala(da(k), px, v => Math.max(0, v + un(+antes.carga_kg) - un(da(i)))) : da(k);
    }
    if (c == null) c = antes && antes.carga_kg != null ? +antes.carga_kg : px.carga == null && alvo && alvo.carga_kg != null ? +alvo.carga_kg : px.carga;
    if (!med.r) {
      if (med.c) o.c = c;
      if (med.m) o.m = x.distancia_m != null ? +x.distancia_m : !med.c && antes ? +antes.distancia_m : px.dist != null ? (uj && manual ? +uj.distancia_m || px.dist : uj && med.c && px.tipo === 'manter' && !px.folga ? Math.max(+uj.distancia_m || 0, px.dist) : px.dist) : null;
      if (med.t) o.t = segDe(x) > 0 ? segDe(x) : px.exato ? px.tempo : med.m ? px.tempo : aq ? Math.min(20, px.tempo) : uj && manual ? segDe(uj) : uj && px.tipo === 'manter' && !px.folga ? Math.max(segDe(uj), px.tempo) : px.tempo;
      return o;
    }
    if (x.repeticoes > 0) return {c, r: x.repeticoes};
    if (aq) return {c, r: alvo && alvo.repeticoes_max || 8};
    if (drop(x)) return {c, r: mx};
    if (!u) return {c, r: mx};
    const ur = uj.repeticoes, cu = +uj.carga_kg || 0, menor = Math.min.apply(null, u.series.map(s => s.repeticoes)), dif = c == null ? 0 : (c - cu) * (med.id === 'corpo_ajuda' ? -1 : 1);
    // O treinador pode dizer as repetições de cada série (px.reps). Valem enquanto a carga for a que ele sugeriu.
    const pedida = px.cargas && px.cargas.length ? px.cargas[Math.min(k, px.cargas.length - 1)] : px.carga;
    if (!manual && px.reps && px.reps.length && c === pedida) return {c, r: Math.max(1, Math.min(LIM.repsMax, px.reps[Math.min(k, px.reps.length - 1)]))};
    let r;
    if (manual) r = ur;
    else if (dif > 0) r = Math.max(mn, ur - 2);                             // ficou mais pesado: menos repetições, sem sair da faixa
    else if (dif < 0) r = Math.round((mn + mx) / 2);                   // ficou mais leve: meio da faixa
    else if (px.folga) r = Math.min(ur, Math.max(mn, ur - px.folga));  // semana leve, dia ruim ou começo de ciclo: parar antes
    else if (px.tipo === 'subir') r = ur + (px.mais || 1);             // sem carga para subir: repetições a mais
    else if (alvo && alvo.repeticoes_max) r = Math.max(ur, Math.min(mx, ur + 1));   // alvo por série: cada uma persegue o dela
    else r = Math.max(ur, Math.min(mx, menor + 1));                    // mesma carga: fechar pelo menos a menor série + 1
    if (px.tipo === 'reduzir') r = Math.max(mn, r);                    // a série que já está no menor peso não desce, mas também busca o mínimo da faixa
    return {c, r: Math.max(1, Math.min(LIM.repsMax, r))};
  }
  // Texto curto de uma série: 22,5×10, 1:30, +10×8, 400 m · 1:50.
  function curto(v, med, un) {
    const c = v.c == null ? null : g.CALC ? g.CALC.txt(v.c, un) : kg(v.c), t = tempoUn(v.t);
    if (med.m) return (v.m == null ? '–' : distTxt(v.m)) + (med.c && c != null ? ' · ' + c : med.t && v.t ? ' · ' + t : '');
    if (med.t) return (t || '–') + (med.c && c != null ? ' · ' + c : '');
    const r = v.r == null ? '–' : v.r;
    if (med.id === 'corpo_reps') return String(r);
    if (med.id === 'corpo_lastro') return v.c > 0 ? '+' + c + '×' + r : String(r);
    if (med.id === 'corpo_ajuda') return v.c > 0 ? '−' + c + '×' + r : String(r);
    return (c != null ? c + '×' : '') + r;
  }
  const valores = (x, med) => ({c: x.carga_kg == null ? null : +x.carga_kg, r: x.repeticoes, t: med.t ? segDe(x) || null : null, m: x.distancia_m == null ? null : +x.distancia_m});

  // ---------- horário e pausa ----------
  const pausaSeg = (s, agora) => (s.pausa_segundos || 0) + (s.pausada_em ? Math.max(0, Math.round((agora - Date.parse(s.pausada_em)) / 1000)) : 0);
  function minutosDe(s, agora) { if (!s.iniciada_em) return null; agora = s.concluida_em ? Date.parse(s.concluida_em) : agora || Date.now(); return Math.max(0, Math.round(((agora - Date.parse(s.iniciada_em)) / 1000 - pausaSeg(s, agora)) / 60)); }
  const emCurso = s => !!s && !s.concluida_em && !!s.iniciada_em && Date.now() - Date.parse(s.iniciada_em) < LIM.emCursoH * 36e5;
  const retomada = s => s.pausada_em ? com(s, {pausa_segundos: Math.min(86400, pausaSeg(s, Date.now())), pausada_em: null}) : s;
  // Reabrir apaga o término da sessão; o aparelho guarda o de antes, para uma correção não esticar a duração.
  // Os lembretes do aparelho ficam separados por conta.
  function guardada(nome, vazio) { const m = {}, k = () => 'ps2:' + nome + ':' + N.uid; return {ler: () => { try { return JSON.parse(localStorage.getItem(k()) || 'null') || vazio(); } catch (e) { return m[k()] || vazio(); } }, poe: v => { m[k()] = v; try { localStorage.setItem(k(), JSON.stringify(v)); } catch (e) { /* fica na memória */ } }}; }
  const gRe = guardada('reabertos', () => ({})), reabertos = gRe.ler;
  function lembra(sid, v) { const m = reabertos(); delete m[sid]; if (v) m[sid] = v; const ks = Object.keys(m); if (ks.length > 20) delete m[ks[0]]; gRe.poe(m); }
  function reabre(s) {
    if (s.concluida_em) lembra(s.sessao_id, {fim: Date.parse(s.concluida_em), ini: s.iniciada_em ? Date.parse(s.iniciada_em) : null, em: Date.now()});
    return N.grava('tb_sessao', Object.assign({}, s, {concluida_em: null}));
  }
  const esquece = sid => { if (reabertos()[sid]) lembra(sid, null); };
  // Hora de término: agora, se o treino ainda está acontecendo. Série marcada horas depois das outras é correção, não treino:
  // vale o término de antes de reabrir ou, sem ele, a última série feita em seguida.
  function termino(s) {
    const ag = Date.now(), ini = s.iniciada_em ? Date.parse(s.iniciada_em) : null, limite = LIM.esquecidoH * 36e5, r = reabertos()[s.sessao_id];
    const ts = T.seriesDaSessao(s.sessao_id).filter(feita).map(x => Date.parse(x.concluida_em)).sort((a, b) => a - b);
    if (r) { const nova = ts.find(t => t >= r.em); if (nova == null || nova - r.fim > limite) return Math.min(ag, Math.max(ini || 0, r.fim + (ini && r.ini ? ini - r.ini : 0))); }
    if (!ini) return ag;
    const folga = limite + pausaSeg(s, ag) * 1000, fim = ts.reduce((f, t) => f == null || t - f <= folga ? t : f, null);
    return Math.max(ini, fim != null && ag - fim > folga ? fim : ag);
  }
  // {data, inicio 'HH:MM', dur e pausa em minutos} → campos da sessão, ou {erro}.
  function horario(s, f) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.data || '')) return {erro: 'Escolha o dia do treino.'};
    if (f.data > U.hoje()) return {erro: 'O treino não pode ser num dia que ainda não chegou.'};
    const pausa = f.pausa == null ? 0 : f.pausa; if (pausa < 0 || pausa > 720) return {erro: 'Pausa: use de 0 a 720 minutos.'};
    if (!/^\d{2}:\d{2}$/.test(f.inicio || '')) return s.concluida_em && f.dur != null || f.pausa ? {erro: 'Informe a hora em que o treino começou.'} : {ok: com(s, {data_sessao: f.data})};
    const ini = new Date(f.data + 'T' + f.inicio + ':00').getTime(); if (ini > Date.now()) return {erro: 'O treino não pode começar depois de agora.'};
    const o = {data_sessao: f.data, iniciada_em: new Date(ini).toISOString(), pausa_segundos: Math.round(pausa * 60)}; if (!o.pausa_segundos && !s.pausa_segundos) delete o.pausa_segundos;
    if (s.concluida_em) {
      if (!(f.dur >= 1 && f.dur <= LIM.durMax)) return {erro: 'Duração: use de 1 a ' + LIM.durMax + ' minutos.'};
      const fim = ini + (f.dur + pausa) * 6e4; if (fim > Date.now() + 6e4) return {erro: 'Com essa duração o treino terminaria depois de agora.'};
      o.concluida_em = new Date(fim).toISOString();
    }
    return {ok: com(s, o)};
  }

  // ---------- sessão: enquanto nada foi marcado ela é só um rascunho em memória, com os ids já definidos ----------
  const PADRAO_TE = n => ({series_alvo: n, repeticoes_min: 8, repeticoes_max: 12, descanso_segundos: prefs().descanso_padrao_segundos, rir_alvo: 2, ordem: 99, treino_exercicio_id: null});
  // "te" é o da rotina com a sobra que vale hoje (semana do ciclo, dia ruim, semana leve); "te0" é o original.
  const comSobra = (te, dia) => { const r = T.sobraDe(te, dia); return r === te.rir_alvo ? te : Object.assign({}, te, {rir_alvo: r}); };
  // O descanso do passo vale enquanto a pessoa não mudou o da rotina.
  const teDoDia = (te, d, dia) => { const r = comSobra(te, dia), f = passo(te, d); return f && f.p.d && f.passos[0].d === te.descanso_segundos ? Object.assign({}, r, {descanso_segundos: f.p.d}) : r; };
  const aqui = (te, exId, dia) => g.LU && dia.lugar && te.treino_exercicio_id ? g.LU.tePara(te, exId, dia.lugar) : te;
  const monta = s => { const dia = T.modo(s.data_sessao, s); return {virtual: false, sessao: s, dia, itens: T.exDaSessao(s.sessao_id).map(se => { const series = T.seriesDe(se.sessao_exercicio_id), te0 = (se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id)) || PADRAO_TE(series.length); return {se, series, te0, dia, te: se.exercicio_id === te0.exercicio_id ? teDoDia(te0, s.data_sessao, dia) : comSobra(aqui(te0, se.exercicio_id, dia), dia)}; })}; };
  // Semana leve: metade das séries, arredondando para cima; aquecimento fica, drop sai.
  const metade = n => Math.ceil(n / 2);
  function alvosLeves(as) { let q = metade(as.filter(a => !aquec(a) && !drop(a)).length); return as.filter(a => aquec(a) || (!drop(a) && q-- > 0)); }
  // O que entra hoje no lugar do exercício da rotina, por dor, variedade ou porque não dá para fazer onde a pessoa treina: {treino_exercicio_id: exercicio_id}.
  function trocasDoDia(tid, d, lugar, aj) {
    const out = {}; if (!g.GE) return out; T.prescricao(tid).forEach(te => { const x = g.GE.noLugar(te, d, aj); if (x) out[te.treino_exercicio_id] = x.exercicio_id; });
    return lugar && g.LU ? Object.assign(out, g.LU.trocas(tid, d, lugar, out)) : out;
  }
  function rascunho(d, tid) {
    const sid = U.uuid(), s = {sessao_id: sid, treino_id: tid || null, data_sessao: d, iniciada_em: null, concluida_em: null, esforco_percebido: null, observacao: null}; if (!tid) s.nome = 'Treino livre';
    const dia = T.modo(d), aj = tid && g.GE ? T.ajustesDor(tid, d) : {}, doDia = tid ? trocasDoDia(tid, d, dia.lugar, aj) : {}; if (dia.deload) s.eh_deload = true; if (dia.lugar) s.lugar_id = dia.lugar.lugar_id;
    return {virtual: true, sessao: s, dia, itens: tid ? T.prescricao(tid).map(te => { const seid = U.uuid(), sub = doDia[te.treino_exercicio_id] || null, f = sub ? null : passo(te, d), todos = alvosDe(te), alvos = f ? alvosDoPasso(f, dia.deload) : dia.deload ? alvosLeves(todos) : todos;
      return {te0: te, dia, te: sub ? comSobra(aqui(te, sub, dia), dia) : teDoDia(te, d, dia), se: com({sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: sub || te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: te.ordem}, {grupo_superserie: te.grupo_superserie}),
        series: alvos.length ? alvos.map((a, i) => serieNova(seid, i + 1, {tipo_serie_id: a.tipo_serie_id})) : Array.from({length: dia.deload ? metade(te.series_alvo) : te.series_alvo}, (_, i) => serieNova(seid, i + 1))}; }) : []};
  }
  // Liga ou desliga a semana leve num treino que já existe: só mexe em série por fazer.
  function poeDeload(sid, leve) {
    const s = N.por('tb_sessao', sid); if (!s || s.concluida_em || !!s.eh_deload === !!leve) return; N.grava('tb_sessao', Object.assign({}, s, {eh_deload: !!leve}));
    T.exDaSessao(sid).forEach(se => { const te = se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id); if (!te) return;
      const quer = quantas(te, s.data_sessao, leve), normais = () => T.seriesDe(se.sessao_exercicio_id).filter(x => !aquec(x) && !drop(x));
      for (let xs = normais(); xs.length > quer && !feita(xs[xs.length - 1]); xs = normais()) tiraSerie(xs[xs.length - 1].serie_id);
      const n = quer - normais().length; if (n > 0) insereSeries(se.sessao_exercicio_id, T.seriesDe(se.sessao_exercicio_id).length, Array.from({length: n}, () => ({}))); });
  }
  const poeNaConta = exId => { const x = N.por('tb_exercicio', exId); if (g.CAT && (!x || x.ativo === false)) { const c = g.CAT.doExercicio(exId); if (c) g.CAT.usar(c.id); } return N.por('tb_exercicio', exId); };
  // Exercícios que só a variação do dia pôs na conta, lembrados neste aparelho. Os que a pessoa criou ou escolheu nunca entram aqui.
  const gVar = guardada('variacoes', () => []), variacoes = gVar.ler, anotaVariacao = id => gVar.poe(variacoes().filter(x => x !== id).concat(id).slice(-60));
  // Tira da conta os que ficaram sem treino e sem rotina. Quem tem anotação, substituto ou progressão desligada foi mexido pela pessoa e fica.
  function tiraVariacoes() {
    const ed = JSON.stringify(g.__app ? [g.__app.E.ui.ed, g.__app.E.ui.edAluno] : '');      // rotina aberta no editor, a própria ou a de um aluno, ainda sem salvar
    variacoes().forEach(id => { const e = N.por('tb_exercicio', id); if (e && !e.progressao_desligada && !ed.includes(id) && !['exercicio_id', 'substituto_exercicio_id'].some(c => N.de('tb_exercicio_substituto', c, id).length)) g.CAT.devolver([id]); });
  }
  const entraHoje = id => { const falta = !N.por('tb_exercicio', id); if (poeNaConta(id) && falta) anotaVariacao(id); };
  // Mudou de lugar com o treino já aberto: o que ainda não começou se ajusta ao lugar novo; série feita e exercício que a pessoa escolheu ficam como estão.
  function mudaLugar(sid, lugarId, antes) {
    const s = N.por('tb_sessao', sid), novo = g.LU.por(lugarId), velho = g.LU.doTreino(s), aj = s.treino_id ? T.ajustesDor(s.treino_id, s.data_sessao) : {}, eram = antes || !s.treino_id ? antes || {} : trocasDoDia(s.treino_id, s.data_sessao, velho, aj), sao = s.treino_id ? trocasDoDia(s.treino_id, s.data_sessao, novo, aj) : {};
    N.grava('tb_sessao', com(s, {lugar_id: lugarId || null}));
    T.exDaSessao(sid).forEach(se => { const te = se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id); if (!te || T.seriesDe(se.sessao_exercicio_id).some(feita)) return;
      const quer = sao[te.treino_exercicio_id] || te.exercicio_id, doApp = [te.exercicio_id, eram[te.treino_exercicio_id]].includes(se.exercicio_id); if (se.exercicio_id === quer || !(doApp || !g.LU.daPara(novo, se.exercicio_id)) || T.exDaSessao(sid).some(x => x !== se && x.exercicio_id === quer)) return;
      if (quer !== te.exercicio_id) entraHoje(quer); troca(se.sessao_exercicio_id, quer); });
    tiraVariacoes();
  }
  function gravaRascunho(e) { N.grava('tb_sessao', Object.assign({criado_em: U.agora()}, e.sessao)); e.itens.forEach(it => { if (it.te0 && it.se.exercicio_id !== it.te0.exercicio_id) entraHoje(it.se.exercicio_id); N.grava('tb_sessao_exercicio', it.se); it.series.forEach(x => N.grava('tb_serie', x)); }); return monta(N.por('tb_sessao', e.sessao.sessao_id)); }

  // Treino encerrado: a variação do dia que ficou sem nenhuma série volta a ser o exercício da rotina, e o que só ela tinha posto na conta sai.
  function limpaVariacao(sid) {
    const s = N.por('tb_sessao', sid); if (!s || !s.treino_id || !g.GE) return; const aj = T.ajustesDor(s.treino_id, s.data_sessao);
    T.exDaSessao(sid).forEach(se => { const te = se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id), exId = se.exercicio_id; if (!te || te.exercicio_id === exId || aj[te.treino_exercicio_id] || T.seriesDe(se.sessao_exercicio_id).some(feita) || !g.GE.trocaDoDia(te, exId, s.data_sessao, aj, s)) return;
      N.grava('tb_sessao_exercicio', Object.assign({}, se, {exercicio_id: te.exercicio_id})); });
    tiraVariacoes();
  }

  // ---------- mexer nas séries e nos exercícios de um treino já gravado ----------
  const renumera = (t, xs) => xs.forEach((x, i) => { if (x.ordem !== i + 1) N.grava(t, Object.assign({}, x, {ordem: i + 1})); });
  // Põe séries na posição k do exercício, empurrando as outras. Devolve os ids novos.
  function insereSeries(seid, k, novas) {
    const ss = T.seriesDe(seid), cabem = novas.slice(0, Math.max(0, LIM.series - ss.length)); if (!cabem.length) return [];
    ss.slice(k).reverse().forEach(x => N.grava('tb_serie', Object.assign({}, x, {ordem: x.ordem + cabem.length})));
    const base = k ? ss[k - 1].ordem : ss.length ? ss[0].ordem - 1 : 0;
    return cabem.map((n, i) => N.grava('tb_serie', serieNova(seid, base + i + 1, n)).serie_id);
  }
  function tiraSerie(sid) { const x = N.por('tb_serie', sid); if (!x) return; const seid = x.sessao_exercicio_id; N.apaga('tb_serie', x); renumera('tb_serie', T.seriesDe(seid)); }
  function somaExercicio(sid, exId, k, extra) {
    const ses = T.exDaSessao(sid), seid = U.uuid(), pos = k == null ? ses.length : k;
    ses.slice(pos).forEach((x, i) => N.grava('tb_sessao_exercicio', Object.assign({}, x, {ordem: pos + i + 2}))); renumera('tb_sessao_exercicio', T.exDaSessao(sid).slice(0, pos));
    const o = Object.assign({series: 3, treino_exercicio_id: null, grupo_superserie: null}, extra);
    N.grava('tb_sessao_exercicio', com({sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: exId, treino_exercicio_id: o.treino_exercicio_id, ordem: pos + 1}, {grupo_superserie: o.grupo_superserie}));
    for (let i = 1; i <= o.series; i++) N.grava('tb_serie', serieNova(seid, i));
    return seid;
  }
  // Grupo com um exercício só deixa de ser supersérie.
  function limpaGrupos(sid) { const ses = T.exDaSessao(sid), n = {}; ses.forEach(x => { if (x.grupo_superserie != null) n[x.grupo_superserie] = (n[x.grupo_superserie] || 0) + 1; }); ses.forEach(x => { if (x.grupo_superserie != null && n[x.grupo_superserie] < 2) N.grava('tb_sessao_exercicio', Object.assign({}, x, {grupo_superserie: null})); }); }
  // Tira o exercício e devolve o que precisa para desfazer.
  function tiraExercicio(seid) {
    const se = N.por('tb_sessao_exercicio', seid); if (!se) return null; const ses = T.exDaSessao(se.sessao_id), volta = {se, series: T.seriesDe(seid), k: ses.findIndex(x => x.sessao_exercicio_id === seid), grupos: ses.map(x => [x.sessao_exercicio_id, x.grupo_superserie])};
    volta.series.forEach(x => N.apaga('tb_serie', x)); N.apaga('tb_sessao_exercicio', se); renumera('tb_sessao_exercicio', T.exDaSessao(se.sessao_id)); limpaGrupos(se.sessao_id);
    return volta;
  }
  function devolveExercicio(v) {
    if (!v || !N.por('tb_sessao', v.se.sessao_id)) return false; const ses = T.exDaSessao(v.se.sessao_id), k = Math.min(v.k, ses.length);
    ses.slice(k).forEach((x, i) => N.grava('tb_sessao_exercicio', Object.assign({}, x, {ordem: k + i + 2})));
    N.grava('tb_sessao_exercicio', Object.assign({}, v.se, {ordem: k + 1})); v.series.forEach(x => N.grava('tb_serie', x));
    v.grupos.forEach(([id, gr]) => { const x = N.por('tb_sessao_exercicio', id); if (x && (x.grupo_superserie == null) !== (gr == null)) N.grava('tb_sessao_exercicio', com(x, {grupo_superserie: gr})); });
    return true;
  }
  // Sobe (-1) ou desce (+1). A supersérie anda junta; dentro dela, os exercícios trocam de lugar entre si.
  function move(seid, dir) {
    const se = N.por('tb_sessao_exercicio', seid), ses = T.exDaSessao(se.sessao_id), i = ses.findIndex(x => x.sessao_exercicio_id === seid), viz = ses[i + dir]; if (!viz) return false;
    const gr = x => x.grupo_superserie, bloco = x => gr(x) == null ? [x] : ses.filter(y => gr(y) === gr(x));
    const meu = gr(se) != null && gr(viz) === gr(se) ? [se] : bloco(se), alvo = meu.length === 1 && gr(viz) === gr(se) && gr(se) != null ? [viz] : bloco(ses[dir < 0 ? ses.indexOf(meu[0]) - 1 : ses.indexOf(meu[meu.length - 1]) + 1] || viz);
    const resto = ses.filter(x => !meu.includes(x)), p = dir < 0 ? resto.indexOf(alvo[0]) : resto.indexOf(alvo[alvo.length - 1]) + 1; if (p < 0) return false;
    renumera('tb_sessao_exercicio', resto.slice(0, p).concat(meu, resto.slice(p))); return true;
  }
  // Troca por qualquer exercício. Série já feita fica com o exercício em que foi feita; o novo entra logo depois com as que faltam.
  function troca(seid, exId) {
    const se = N.por('tb_sessao_exercicio', seid), ss = T.seriesDe(seid), fs = ss.filter(feita); if (!se || se.exercicio_id === exId) return seid;
    if (!fs.length) { N.grava('tb_sessao_exercicio', Object.assign({}, se, {exercicio_id: exId})); ss.forEach(x => { if (aquec(x)) N.apaga('tb_serie', x); else if (x.carga_kg != null || x.repeticoes != null || x.tempo_segundos != null || x.distancia_m != null) N.grava('tb_serie', com(x, {carga_kg: null, repeticoes: null, tempo_segundos: null, distancia_m: null})); }); renumera('tb_serie', T.seriesDe(seid)); return seid; }
    const faltam = ss.filter(x => !feita(x) && !aquec(x) && !drop(x)).length, k = T.exDaSessao(se.sessao_id).findIndex(x => x.sessao_exercicio_id === seid);
    ss.filter(x => !feita(x)).forEach(x => N.apaga('tb_serie', x)); renumera('tb_serie', T.seriesDe(seid));
    return somaExercicio(se.sessao_id, exId, k + 1, {series: Math.max(1, faltam), treino_exercicio_id: se.treino_exercicio_id, grupo_superserie: se.grupo_superserie});
  }
  // Junta com o exercício de baixo. Se um dos dois já está num grupo, o outro entra nele.
  function junta(seid) {
    const se = N.por('tb_sessao_exercicio', seid), ses = T.exDaSessao(se.sessao_id), viz = ses[ses.findIndex(x => x.sessao_exercicio_id === seid) + 1]; if (!viz) return false;
    const usados = ses.map(x => x.grupo_superserie).filter(x => x != null), novo = se.grupo_superserie != null ? se.grupo_superserie : viz.grupo_superserie != null ? viz.grupo_superserie : Array.from({length: 20}, (_, i) => i + 1).find(n => !usados.includes(n));
    if (novo == null) return false; const velho = viz.grupo_superserie;
    ses.forEach(x => { if (x === se || x === viz || (velho != null && x.grupo_superserie === velho)) N.grava('tb_sessao_exercicio', Object.assign({}, x, {grupo_superserie: novo})); }); return true;
  }
  // Sai da supersérie. Quem estava no meio vai para depois dela, para o grupo continuar junto na tela.
  function separa(seid) {
    const se = N.por('tb_sessao_exercicio', seid), gr = se.grupo_superserie, ses = T.exDaSessao(se.sessao_id); if (gr == null) return;
    N.grava('tb_sessao_exercicio', Object.assign({}, se, {grupo_superserie: null}));
    const i = ses.indexOf(se), outros = ses.filter(x => x !== se && x.grupo_superserie === gr), ult = outros[outros.length - 1];
    if (outros.length > 1 && ses.indexOf(outros[0]) < i && ses.indexOf(ult) > i) { const resto = T.exDaSessao(se.sessao_id).filter(x => x.sessao_exercicio_id !== seid), p = resto.findIndex(x => x.sessao_exercicio_id === ult.sessao_exercicio_id) + 1; renumera('tb_sessao_exercicio', resto.slice(0, p).concat(N.por('tb_sessao_exercicio', seid), resto.slice(p))); }
    limpaGrupos(se.sessao_id);
  }

  // ---------- atualizar a rotina com o que mudou hoje ----------
  const deRotina = xs => xs.filter(x => !aquec(x) && !drop(x)).length;
  // Compara o treino feito com a rotina: null se nada mudou ou se a rotina não é mais do plano; senão {entram, saem, series, ordem}.
  function mudancas(sid) {
    const s = N.por('tb_sessao', sid); if (!s || !s.treino_id || !T.treinos().some(t => t.treino_id === s.treino_id)) return null;
    const nome = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício', rot = T.prescricao(s.treino_id), hj = semTrocaDoDia(s, feitoComo(sid)); if (!hj.length || s.eh_deload) return null;
    const nR = te => { const a = alvosDe(te); return a.length ? deRotina(a) : te.series_alvo; }, idsR = rot.map(x => x.exercicio_id), idsH = hj.map(x => x.exercicio_id);
    const entram = hj.filter(x => !idsR.includes(x.exercicio_id)).map(x => nome(x.exercicio_id)), saem = rot.filter(x => !idsH.includes(x.exercicio_id)).map(x => nome(x.exercicio_id));
    const series = hj.map(x => { const te = rot.find(y => y.exercicio_id === x.exercicio_id); return te && !porPassos(te) && nR(te) !== x.n ? {nome: nome(x.exercicio_id), de: nR(te), para: x.n} : null; }).filter(Boolean);
    const ordem = idsR.filter(x => idsH.includes(x)).join() !== idsH.filter(x => idsR.includes(x)).join();
    return entram.length || saem.length || series.length || ordem ? {entram, saem, series, ordem} : null;
  }
  // Um por exercício, na ordem de hoje. Exercício trocado no meio conta como um só: vale o que entrou no lugar, com as séries dos dois.
  function feitoComo(sid) {
    const out = [];
    T.exDaSessao(sid).forEach(se => { const n = deRotina(T.seriesDe(se.sessao_exercicio_id)), ant = out.find(x => x.exercicio_id === se.exercicio_id || (se.treino_exercicio_id && x.te === se.treino_exercicio_id));
      if (ant) { ant.n += n; if (ant.te === se.treino_exercicio_id && se.treino_exercicio_id) ant.exercicio_id = se.exercicio_id; } else out.push({exercicio_id: se.exercicio_id, te: se.treino_exercicio_id, n}); });
    return out.filter(x => x.n > 0);
  }
  // O que mudou só por causa da dor, da variedade ou do lugar não é mudança de rotina: volta a ser o exercício do plano, com as séries dele.
  function semTrocaDoDia(s, hj) {
    if (!g.GE || !s.treino_id) return hj; const aj = T.ajustesDor(s.treino_id, s.data_sessao), rot = T.prescricao(s.treino_id), n = te => { const a = alvosDe(te); return a.length ? deRotina(a) : te.series_alvo; }, lu = g.LU && g.LU.doTreino(s), semJeito = te => !!lu && !g.LU.daPara(lu, te.exercicio_id);
    const out = hj.map(x => { const te = x.te && rot.find(y => y.treino_exercicio_id === x.te); if (!te) return x;
      if (aj[te.treino_exercicio_id] || semJeito(te)) return Object.assign({}, x, {exercicio_id: te.exercicio_id, n: n(te)}); return x.exercicio_id !== te.exercicio_id && g.GE.trocaDoDia(te, x.exercicio_id, s.data_sessao, aj, s) ? Object.assign({}, x, {exercicio_id: te.exercicio_id}) : x; });
    rot.forEach((te, i) => { if ((aj[te.treino_exercicio_id] || semJeito(te)) && !out.some(x => x.exercicio_id === te.exercicio_id)) { const k = out.findIndex(x => rot.findIndex(y => y.exercicio_id === x.exercicio_id) > i); out.splice(k < 0 ? out.length : k, 0, {exercicio_id: te.exercicio_id, te: te.treino_exercicio_id, n: n(te)}); } });
    return out;
  }
  // Quem avança por passos tem o número de séries do passo: a rotina guarda o começo e não muda por isso.
  const porPassos = te => { const t = trilha(te); return !!t && t.passos.length > 1; };
  function atualizaRotina(sid) {
    const s = N.por('tb_sessao', sid), d = g.PL.rascunho(), i = d.treinos.findIndex(t => t.ref === s.treino_id); if (i < 0) throw new Error('Essa rotina não está mais no plano.');
    const guardados = {}; d.treinos.forEach(t => t.ex.forEach(e => { if (e.ref) guardados[e.ref] = {te: N.por('tb_treino_exercicio', e.ref), alvos: alvosDe({treino_exercicio_id: e.ref})}; }));
    const t = d.treinos[i], hj = semTrocaDoDia(s, feitoComo(sid));
    t.ex = hj.map(x => { const b = t.ex.find(e => e.exercicio_id === x.exercicio_id) || t.ex.find(e => e.ref && e.ref === x.te); const base = b || g.PL.exNovo(x.exercicio_id), te0 = b && b.ref && N.por('tb_treino_exercicio', b.ref), n = te0 && te0.exercicio_id === x.exercicio_id && porPassos(te0) ? b.series_alvo : Math.min(10, x.n); return g.PL.comSeries ? g.PL.comSeries(base, n, x.exercicio_id) : Object.assign({}, base, {exercicio_id: x.exercicio_id, series_alvo: n}); });
    const planejado = d.treinos.map(y => y.ex.map(e => e.ref)), r = g.PL.salvar(d), ts = T.treinos();
    // O que a gravação do plano não leva sozinha (supersérie, nota da rotina e alvo por série) vai junto, para nada se perder.
    ts.forEach((tr, a) => T.prescricao(tr.treino_id).forEach((te, b) => { const v = guardados[(planejado[a] || [])[b]]; if (!v || !v.te) return;
      const falta = {}; ['grupo_superserie', 'observacao'].forEach(k => { if (te[k] == null && v.te[k] != null) falta[k] = v.te[k]; }); if (Object.keys(falta).length) N.grava('tb_treino_exercicio', Object.assign({}, te, falta));
      if (v.alvos.length && !alvosDe(te).length && te.exercicio_id === v.te.exercicio_id && deRotina(v.alvos) === te.series_alvo) v.alvos.forEach(al => N.grava('tb_treino_serie', Object.assign({}, al, {treino_serie_id: U.uuid(), treino_exercicio_id: te.treino_exercicio_id}))); }));
    const s2 = N.por('tb_sessao', sid), novo = ts[i];                     // o treino de hoje passa a apontar para a rotina nova
    if (s2.treino_id === novo.treino_id) { const pres = T.prescricao(novo.treino_id); T.exDaSessao(sid).forEach(se => { const te = pres.find(x => x.exercicio_id === se.exercicio_id); if (te && se.treino_exercicio_id !== te.treino_exercicio_id) N.grava('tb_sessao_exercicio', Object.assign({}, se, {treino_exercicio_id: te.treino_exercicio_id})); }); }
    return r;
  }

  g.RT = {LIM, MEDIDAS, TIPOS, pronto, com, medida, segDe, equipDe, passoCarga, tempoTxt, tempoUn, leTempo, distTxt, aquec, drop, conta, pendente, pendentes, rotuloSerie, grupoDe, seguinte, retoma, descansoDe, naUnidade, dica, previsto, curto, valores,
    minutosDe, emCurso, retomada, reabre, esquece, termino, horario, monta, rascunho, gravaRascunho, trocasDoDia, mudaLugar, poeNaConta, limpaVariacao, tiraVariacoes, linhaEx, poeDeload, insereSeries, tiraSerie, somaExercicio, tiraExercicio, devolveExercicio, move, troca, junta, separa, mudancas, atualizaRotina, prefs, alvosDe, passo, quantas, segSerie, alvoDe, faixaTxt, feitoComo};
})(typeof window !== 'undefined' ? window : globalThis);
