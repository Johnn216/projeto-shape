// Evolução: abre com a resposta ("você está avançando?") e três números; músculos, treinos, gráficos, força e check-in ficam em seções que abrem no toque.
// Entra no app como as outras telas: EV.tela(), EV.acao(nome, botão), EV.campo(ev). EV.abre(exercicio_id) leva ao gráfico de um exercício e EV.abreSecao(id) a uma seção.
// Os totais saem dos mesmos treinos do Histórico (HT.feitos) e as séries de cada exercício são as da Classificação (CL.sessoes): os números batem entre as telas.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, CL = g.CL, MC = g.MC, U = N.U, {esc, num, kg, addDias, diasEntre, hoje, segundaDe, soma} = U;
  const A = () => g.__app, $ = s => document.querySelector(s), cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0;
  const pl = (n, um, varios) => num(n, n % 1 ? 1 : 0) + ' ' + (n === 1 ? um : varios), q = v => num(v, Math.round(v * 10) % 10 ? 1 : 0);
  const maxDe = xs => xs.reduce((a, b) => b > a ? b : a, 0), nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício';
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  // ---------- unidade de carga: a conta é sempre em quilos, só a tela muda ----------
  const LB = 0.45359237, un = () => g.AJ && g.AJ.treino && g.AJ.treino.ler ? g.AJ.treino.ler().unidade : 'kg';
  const naUn = v => un() !== 'lb' ? v : g.CALC ? g.CALC.deKg(v, 'lb') : v / LB;
  const cargaTxt = v => kg(naUn(v)) + ' ' + un(), volTxt = v => num(un() === 'lb' ? v / LB : v, 0) + ' ' + un();
  const volCurto = v => un() === 'kg' && v >= 10000 ? num(v / 1000, 1) + ' t' : volTxt(v);   // como no Histórico
  const tempoTxt = s => s < 60 ? num(s, 0) + ' s' : U.seg2(s) + ' min', distTxt = m => m < 1000 ? kg(m) + ' m' : kg(m / 1000) + ' km';
  const durTxt = m => m < 60 ? num(m, 0) + ' min' : Math.floor(m / 60) + ' h' + (Math.round(m % 60) ? ' ' + U.pad(Math.round(m % 60)) : '');
  const serieTxt = CL.serieTxt;                                           // já sai na unidade da conta

  // ---------- períodos ----------
  const PERIODOS = {sem: 'Semana', d30: '30 dias', m3: '3 meses', a1: '1 ano', tudo: 'Tudo'}, MESES_DE = {m3: 3, a1: 12};
  // O mesmo dia, n meses antes; 31 de maio menos 3 meses cai no último dia de fevereiro.
  function mesesAntes(d, n) { const a = +d.slice(0, 4), m = +d.slice(5, 7) - 1 - n, fim = new Date(a, m + 1, 0).getDate(); return U.iso(new Date(a, m, Math.min(+d.slice(8), fim))); }
  const inicio = (per, h) => per === 'sem' ? segundaDe(h) : per === 'd30' ? addDias(h, -29) : MESES_DE[per] ? addDias(mesesAntes(h, MESES_DE[per]), 1) : '';
  const comAno = (de, ate) => de.slice(0, 4) !== ate.slice(0, 4);
  const dataTxt = (d, ano) => U.fmtData(d) + (ano ? '/' + d.slice(2, 4) : '');

  // ---------- treinos feitos: uma leitura só até alguma tabela mudar ----------
  let refs = [], lista = [];
  function feitos() {
    const agora = ['tb_sessao', 'tb_sessao_exercicio', 'tb_serie', 'tb_exercicio', 'tb_treino'].map(t => N.linhas(t));
    if (agora.some((l, i) => l !== refs[i])) { refs = agora; lista = g.HT.feitos(); }
    return lista;
  }

  // ---------- músculos no período ----------
  const NIVEL = {nada: 'Sem treino', abaixo: 'Abaixo do mínimo', faixa: 'Na faixa', acima: 'Acima do máximo'};
  function contaMusculos(ts) {
    const m = {};
    ts.forEach(t => t.exs.forEach(e => { const q = T.contaSeries(e.series); if (!q) return;
      T.musculos(e.se.exercicio_id).forEach(x => { const k = x.grupo_muscular_id, n = q * x.fator_volume, o = m[k] = m[k] || {n: 0, exs: {}}; o.n += n; o.exs[e.se.exercicio_id] = (o.exs[e.se.exercicio_id] || 0) + n; }); }));
    return m;
  }
  // Séries de cada grupo no período e a média por semana, que é o que se compara com o mínimo e o máximo.
  // Quem começou há pouco não é cobrado pelas semanas em que ainda não treinava.
  function musculos(per, h) {
    h = h || hoje(); const todos = feitos(), de = inicio(per, h), ts = todos.filter(t => t.data >= de && t.data <= h), m = contaMusculos(ts), seg = segundaDe(h);
    const ini = todos.length && todos[0].data > de ? todos[0].data : de, semanas = per === 'sem' || !ts.length ? 1 : Math.max(1, (diasEntre(ini, h) + 1) / 7);
    const antes = per === 'sem' ? contaMusculos(todos.filter(t => t.data >= addDias(seg, -7) && t.data < seg)) : {}, total = soma(Object.keys(m).map(k => m[k].n));
    const grupos = T.volume(seg).map(v => { const o = m[v.id] || {n: 0, exs: {}}, media = Math.round(o.n / semanas * 10) / 10;
      return {id: v.id, nome: v.nome, feito: o.n, media, pct: total ? o.n / total * 100 : 0, min: v.min, max: v.max, planejado: v.planejado, antes: (antes[v.id] || {n: 0}).n,
        nivel: !o.n ? 'nada' : media < v.min ? 'abaixo' : media > v.max ? 'acima' : 'faixa', exs: Object.keys(o.exs).map(id => ({id, nome: nomeEx(id), series: o.exs[id]})).sort((a, b) => b.series - a.series || (a.nome < b.nome ? -1 : 1))}; });
    const porEx = {}; ts.forEach(t => t.exs.forEach(e => { porEx[e.se.exercicio_id] = (porEx[e.se.exercicio_id] || 0) + T.contaSeries(e.series); }));
    const partes = MC.conta(Object.keys(porEx).map(id => ({ref: id, series: porEx[id]})));   // divisão só para mostrar: o total do grupo é o de cima
    return {per, de: ini, ate: h, treinos: ts.length, semanas, grupos, partes};
  }
  function maisFeitos(per, h) {
    h = h || hoje(); const de = inicio(per, h), por = {};
    feitos().filter(t => t.data >= de && t.data <= h).forEach(t => { const vistos = new Set(); t.exs.forEach(e => { const id = e.se.exercicio_id, o = por[id] = por[id] || {id, nome: nomeEx(id), treinos: 0, series: 0}; o.series += T.contaSeries(e.series); if (!vistos.has(id)) { vistos.add(id); o.treinos++; } }); });
    return Object.values(por).sort((a, b) => b.treinos - a.treinos || b.series - a.series || (a.nome < b.nome ? -1 : 1));
  }

  // ---------- mapa do corpo ----------
  // O desenho é do corpo-mapa.js (MC). Aqui só sai a cor: a do grupo, e nenhuma na parte do grupo que ficou sem treino.
  const RISCAS = '<defs><pattern id="ev-riscas" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="ev-r1" width="14" height="14"/><rect class="ev-r2" width="5" height="14"/></pattern></defs>';
  const EXTRAS = Object.keys(MC.PARTES).filter(p => !MC.PARTES[p].grupo);   // trapézio, lombar, antebraço...: fora dos 10 grupos, sem mínimo nem máximo
  function mapa(o, sel) {
    const por = {}; o.grupos.forEach(x => { por[x.id] = x; });
    const parte = p => { const v = por[MC.PARTES[p].grupo], n = o.partes[p] || 0; if (!v) return {classe: 'ev-m ev-' + (n ? 'extra' : 'nada'), titulo: MC.nomeParte(p) + ': ' + (n ? 'treinado' : 'sem treino')};
      const nivel = n ? v.nivel : 'nada'; return {classe: 'ev-m ev-' + nivel, pinta: nivel === 'acima' ? 'url(#ev-riscas)' : '', titulo: MC.nomeParte(p) + (n ? '. ' + v.nome + ': ' + resumoDe(o, v) : ': sem treino')}; };
    const tx = ['acima', 'faixa', 'abaixo', 'nada'].map(n => { const xs = o.grupos.filter(v => v.nivel === n).map(v => v.nome); return xs.length ? NIVEL[n] + ': ' + xs.join(', ') : ''; }).filter(Boolean).join('. ');
    return MC.mapa({classe: 'ev-mapa', rotulo: 'Mapa do corpo, frente e costas. ' + tx + '.', sel, parte, defs: RISCAS});
  }
  // Partes sem treino em músculo que foi treinado: o buraco que o total do grupo esconde. Grupo inteiro sem treino entra com o nome dele.
  const faltou = o => !o.treinos ? [] : o.grupos.reduce((l, v) => { const ps = MC.DO_GRUPO[v.id] || [], sem = ps.filter(p => !o.partes[p]); return l.concat(!v.feito ? [{m: v.id, nome: v.nome}] : sem.map(p => ({m: v.id, nome: MC.nomeParte(p).split(',')[0]}))); }, []);

  // ---------- descanso: há quantos dias cada músculo foi o principal de um exercício ----------
  const PAUSA = [['p1', 'Hoje ou ontem', 1], ['p2', '2 a 3 dias', 3], ['p3', '4 a 7 dias', 7], ['nada', 'Mais de 7 dias', Infinity]], pausaDe = d => PAUSA.find(x => d <= x[2]);
  function descanso(h) {
    h = h || hoje(); const partes = {}, onde = {}, vistos = {};
    feitos().filter(t => t.data <= h).forEach(t => t.exs.forEach(e => { if (!T.contaSeries(e.series)) return; const id = e.se.exercicio_id, ps = vistos[id] || (vistos[id] = MC.doExercicio(id)); Object.keys(ps).forEach(p => { if (ps[p].papel === 'principal') { partes[p] = t.data; onde[p] = t.s; } }); }));
    const dias = p => partes[p] ? diasEntre(partes[p], h) : Infinity, um = (id, nome, ps) => { const u = ps.reduce((a, p) => partes[p] && (!a || partes[p] >= partes[a]) ? p : a, null); return {id, nome, dias: u ? dias(u) : Infinity, data: u ? partes[u] : null, sessao: u ? onde[u] : null}; };
    return {ate: h, dias, partes, grupos: N.linhas('tb_grupo_muscular').slice().sort(cmp('ordem')).map(m => um(m.grupo_muscular_id, m.nome, MC.DO_GRUPO[m.grupo_muscular_id] || [])).concat(EXTRAS.filter(p => partes[p]).map(p => um(p, MC.PARTES[p].nome, [p])))};
  }
  const haDias = d => d === Infinity ? 'sem treino direto' : d === 0 ? 'hoje' : d === 1 ? 'ontem' : 'há ' + d + ' dias';
  function mapaDescanso(o, sel) {
    const parte = p => ({classe: 'ev-m ev-' + pausaDe(o.dias(p))[0], titulo: MC.nomeParte(p) + ': ' + haDias(o.dias(p))});
    return MC.mapa({classe: 'ev-mapa', sel, parte, rotulo: 'Mapa do descanso, frente e costas. ' + o.grupos.map(x => x.nome + ': ' + haDias(x.dias)).join(', ') + '.'});
  }
  const resumoDe = (o, v) => !v.feito ? 'sem treino' : (o.per === 'sem' ? pl(v.feito, 'série', 'séries') : q(v.media) + ' séries por semana') + ', ' + NIVEL[v.nivel].toLowerCase();

  // ---------- treinos agrupados em semanas, meses ou anos ----------
  const METRICAS_TREINO = {
    treinos: {nome: 'Treinos', v: () => 1, txt: v => pl(v, 'treino', 'treinos'), media: v => num(v, 1) + ' treinos'},
    tempo: {nome: 'Tempo', v: t => t.minutos || 0, txt: durTxt},
    volume: {nome: 'Volume', v: t => t.volume, txt: volCurto},
    // Exercício por tempo pode guardar os segundos no lugar das repetições: não conta aqui.
    reps: {nome: 'Repetições', v: t => soma(t.exs.filter(e => CL.tipoDe(e.se.exercicio_id) !== 'tempo').map(e => soma(e.series.map(x => x.repeticoes || 0)))), txt: v => pl(v, 'repetição', 'repetições')}
  };
  function blocos(met, per, h) {
    h = h || hoje(); const todos = feitos().filter(t => t.data <= h), M = METRICAS_TREINO[met], prim = todos.length ? todos[0].data : h, ym = d => d.slice(0, 7);
    const mesesVida = (+h.slice(0, 4) - +prim.slice(0, 4)) * 12 + +h.slice(5, 7) - +prim.slice(5, 7) + 1, passo = per === 'm3' ? 'semana' : per === 'a1' || mesesVida <= 24 ? 'mes' : 'ano';
    let bs; const mes = i => U.iso(new Date(+h.slice(0, 4), +h.slice(5, 7) - 1 - i, 1));
    if (passo === 'semana') bs = Array.from({length: 13}, (_, i) => { const de = addDias(segundaDe(h), -7 * (12 - i)); return {de, ate: addDias(de, 6), rot: U.fmtData(de), nome: 'Semana de ' + U.fmtData(de)}; });
    else if (passo === 'mes') { const n = per === 'a1' ? 12 : mesesVida; bs = Array.from({length: n}, (_, i) => { const de = mes(n - 1 - i), m = +de.slice(5, 7) - 1; return {de, ate: addDias(mes(n - 2 - i), -1), rot: MESES[m].slice(0, 3) + (n > 12 ? '/' + de.slice(2, 4) : ''), nome: MESES[m] + ' de ' + de.slice(0, 4)}; }); }
    else bs = Array.from({length: +h.slice(0, 4) - +prim.slice(0, 4) + 1}, (_, i) => { const a = String(+prim.slice(0, 4) + i); return {de: a + '-01-01', ate: a + '-12-31', rot: a, nome: a}; });
    bs.forEach(b => { b.v = soma(todos.filter(t => t.data >= b.de && t.data <= b.ate).map(M.v)); });
    // Média só do que já fechou, a partir do primeiro treino: a semana em andamento puxaria para baixo.
    const fechados = bs.filter(b => b.ate < h && b.ate >= prim);
    return {met, per, passo, blocos: bs, media: fechados.length > 1 ? soma(fechados.map(b => b.v)) / fechados.length : null, meta: met === 'treinos' && passo === 'semana' ? T.meta('treinos_semana', h) || 6 : null};
  }

  // ---------- pontos de um exercício ----------
  const reps = x => x.repeticoes || 0, segs = x => +x.tempo_segundos || x.repeticoes || 0, mets = x => +x.distancia_m || 0, carga = x => +x.carga_kg || 0;
  const topo = f => ss => ss.reduce((a, x) => f(x) > f(a) || (f(x) === f(a) && reps(x) > reps(a)) ? x : a);
  // serie: a que vale para a métrica. v: o número do treino. eixo: como o valor aparece na escala.
  const METRICAS = {
    forca: {nome: 'Força estimada', curto: 'Força est.', serie: topo(T.e1rm), v: (x, ss) => T.e1rm(x), carga: true, casas: 0, txt: v => num(naUn(v), 0) + ' ' + un(), nota: 'Força estimada para 1 repetição: carga × (1 + repetições ÷ 30), pela melhor série de cada treino.'},
    carga: {nome: 'Maior carga', curto: 'Carga', serie: topo(carga), v: x => carga(x), carga: true, txt: cargaTxt, nota: 'A maior carga usada em cada treino.'},
    ajuda: {nome: 'Menor ajuda', curto: 'Ajuda', serie: topo(x => -carga(x)), v: x => carga(x), carga: true, menor: true, txt: cargaTxt, nota: 'O peso de ajuda da série mais difícil de cada treino. Quanto menos, melhor.'},
    volume: {nome: 'Volume no treino', curto: 'Volume', serie: topo(T.e1rm), v: (x, ss) => soma(ss.map(s => carga(s) * reps(s))), carga: true, casas: 0, txt: volTxt, nota: 'Carga × repetições, somando todas as séries do treino.'},
    reps: {nome: 'Repetições no treino', curto: 'Repetições', serie: topo(T.e1rm), v: (x, ss) => soma(ss.map(reps)), casas: 0, txt: v => num(v, 0), nota: 'Todas as repetições do exercício no treino.'},
    reps_serie: {nome: 'Mais repetições', curto: 'Repetições', serie: topo(reps), v: x => reps(x), casas: 0, txt: v => num(v, 0), nota: 'A série com mais repetições de cada treino.'},
    tempo: {nome: 'Maior tempo', curto: 'Tempo', serie: topo(segs), v: x => segs(x), txt: tempoTxt, eixo: v => v < 60 ? num(v, 0) + ' s' : U.seg2(Math.round(v)), nota: 'A série mais longa de cada treino.'},
    tempo_treino: {nome: 'Tempo no treino', curto: 'Tempo', serie: topo(segs), v: (x, ss) => soma(ss.map(segs)), txt: tempoTxt, eixo: v => v < 60 ? num(v, 0) + ' s' : U.seg2(Math.round(v)), nota: 'O tempo de todas as séries somado.'},
    distancia: {nome: 'Maior distância', curto: 'Distância', serie: topo(mets), v: x => mets(x), txt: distTxt, eixo: distTxt, nota: 'A série mais longa de cada treino.'},
    distancia_treino: {nome: 'Distância no treino', curto: 'Distância', serie: topo(mets), v: (x, ss) => soma(ss.map(mets)), txt: distTxt, eixo: distTxt, nota: 'A distância de todas as séries somada.'},
    duracao: {nome: 'Tempo no treino', curto: 'Tempo', serie: topo(mets), v: (x, ss) => soma(ss.map(s => +s.tempo_segundos || 0)), txt: tempoTxt, eixo: v => v < 60 ? num(v, 0) + ' s' : U.seg2(Math.round(v)), nota: 'O tempo de todas as séries somado.'}
  };
  const DO_TIPO = {carga: ['forca', 'carga', 'volume', 'reps'], corpo: ['reps_serie', 'reps', 'carga'], assistido: ['ajuda', 'reps_serie', 'reps'], tempo: ['tempo', 'tempo_treino', 'carga'], distancia: ['distancia', 'distancia_treino', 'duracao', 'carga']};
  // Só entra a métrica que tem algum número: carga em barra fixa aparece quando houve carga extra.
  const metricasDe = exId => { const ss = CL.sessoes(exId), ms = DO_TIPO[CL.tipoDe(exId)], um = m => m === 'ajuda' || ss.some(s => METRICAS[m].v(METRICAS[m].serie(s.series), s.series) > 0), ok = ms.filter(um); return ok.length ? ok : ms.slice(0, 1); };
  function pontos(exId, met, per, h) {
    h = h || hoje(); const de = inicio(per, h), M = METRICAS[met];
    return CL.sessoes(exId).filter(s => s.data >= de && s.data <= h).map(s => { const x = M.serie(s.series); return {data: s.data, sessao_id: s.sessao_id, deload: s.deload, serie: x, v: M.v(x, s.series)}; }).filter(p => M.menor || p.v > 0);
  }
  const melhorDe = (ps, M) => ps.reduce((a, p) => (M.menor ? p.v < a.v : p.v > a.v) ? p : a);

  // ---------- gráfico de linha: toque, mouse ou setas mostram cada treino ----------
  function grafico(ps, M, tipo, aria) {
    const W = 340, H = 172, L = 44, R = 12, Tp = 14, B = 24, ano = comAno(ps[0].data, ps[ps.length - 1].data), val = p => M.carga ? (M.casas === 0 && un() === 'lb' ? p.v / LB : naUn(p.v)) : p.v, ys = ps.map(val);
    let lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys); if (hi - lo < 1) { hi += 0.5; lo = Math.max(0, lo - 0.5); }
    const pd = (hi - lo) * 0.1, y0 = lo - pd, y1 = hi + pd, dx = diasEntre(ps[0].data, ps[ps.length - 1].data), f = n => n.toFixed(1);
    // Dois treinos no mesmo dia e mais nada: sem distância no tempo, os pontos se espalham pela ordem.
    const X = (p, i) => L + (dx ? diasEntre(ps[0].data, p.data) / dx : i / (ps.length - 1)) * (W - L - R), Y = v => Tp + (y1 - v) / (y1 - y0) * (H - Tp - B);
    const xy = ps.map((p, i) => [+f(X(p, i)), +f(Y(ys[i]))]), d = xy.map((a, i) => (i ? 'L' : 'M') + a[0] + ' ' + a[1]).join(''), casas = M.casas === 0 && hi - lo >= 2 ? 0 : hi - lo < 4 ? 1 : 0;
    const eixo = M.eixo || (v => num(v, casas)), ticks = Array.from(new Map([lo, (lo + hi) / 2, hi].map(v => [eixo(v), v]))), mi = ps.indexOf(melhorDe(ps, M)), u = ps.length - 1;
    const lidos = ps.map((p, i) => [xy[i][0], xy[i][1], M.txt(p.v), dataTxt(p.data, ano) + ' · ' + serieTxt(p.serie, tipo) + (p.deload ? ' · semana leve' : '')]);
    return `<div class="ev-g"><p class="ev-lido" aria-live="polite"><b>${esc(lidos[u][2])}</b> <span>${esc(lidos[u][3])}</span></p>
      <svg class="graf ev-svg" viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${esc(aria)}. Use as setas para ler cada treino." data-i="${u}" data-p="${esc(JSON.stringify(lidos))}">` +
      ticks.map(t => `<line class="grade" x1="${L}" x2="${W - R}" y1="${f(Y(t[1]))}" y2="${f(Y(t[1]))}"/><text x="${L - 6}" y="${f(Y(t[1]) + 4)}" text-anchor="end">${esc(t[0])}</text>`).join('') +
      `<path class="area" d="${d}L${xy[u][0]} ${H - B}L${xy[0][0]} ${H - B}Z"/><path class="l1" d="${d}"/>` + (ps.length <= 40 ? xy.map((a, i) => `<circle class="pt${ps[i].deload ? ' leve' : ''}" cx="${a[0]}" cy="${a[1]}" r="2.6"/>`).join('') : '') +
      `<circle class="ev-melhor" cx="${xy[mi][0]}" cy="${xy[mi][1]}" r="6.5"/><line class="ev-mira" x1="${xy[u][0]}" x2="${xy[u][0]}" y1="${Tp}" y2="${H - B}"/><circle class="fim" cx="${xy[u][0]}" cy="${xy[u][1]}" r="5"/>` +
      `<text x="${L}" y="${H - 6}">${dataTxt(ps[0].data, ano)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${dataTxt(ps[u].data, ano)}</text></svg></div>`;
  }
  function le(svg, i) {
    const ps = JSON.parse(svg.dataset.p), p = ps[Math.max(0, Math.min(ps.length - 1, i))]; if (!p) return; svg.dataset.i = ps.indexOf(p);
    const c = svg.querySelector('.fim'), m = svg.querySelector('.ev-mira'), t = svg.parentNode.querySelector('.ev-lido');
    c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); m.setAttribute('x1', p[0]); m.setAttribute('x2', p[0]); t.firstElementChild.textContent = p[2]; t.lastElementChild.textContent = p[3];
  }
  if (g.document) {
    const aponta = ev => { const s = ev.target.closest && ev.target.closest('.ev-svg'); if (!s) return; const r = s.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * 340, ps = JSON.parse(s.dataset.p); let k = 0; ps.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(ps[k][0] - x)) k = i; }); if (String(k) !== s.dataset.i) le(s, k); };
    document.addEventListener('pointermove', aponta); document.addEventListener('pointerdown', aponta);
    document.addEventListener('keydown', ev => { const s = ev.target.closest && ev.target.closest('.ev-svg'), n = {ArrowLeft: -1, ArrowRight: 1}[ev.key]; if (!s) return; if (n) { ev.preventDefault(); le(s, +s.dataset.i + n); } else if (ev.key === 'Home' || ev.key === 'End') { ev.preventDefault(); le(s, ev.key === 'Home' ? 0 : 1e9); } });
    // Quem vem de "Ver os avisos do treinador" (Hoje) já encontra os avisos abertos.
    document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('#app a[href="#evolucao"]'); if (a) est().sec.avisos = true; });
    document.addEventListener('click', ev => { const m = ev.target.closest && ev.target.closest('.ev-mapa') && MC.noToque(ev); if (m) { escolheMusculo(m.m, 'mapa'); pinta(); } });
  }

  // ---------- estado da tela ----------
  const est = () => { const u = A().E.ui; return u.ev || (u.ev = {ver: 'series', per: 'sem', mus: null, musDe: null, todosEx: false, met: 'treinos', perT: 'm3', bloco: null, ex: null, metEx: null, perE: 'm3', sec: {}, ck: null}); };
  const escolheMusculo = (id, de) => { const u = est(), fecha = u.mus === id && u.musDe === de; u.mus = fecha ? null : id; u.musDe = fecha ? null : de; };
  const seg = (acao, ops, atual, rotulo) => `<div class="seg ev-seg" role="group" aria-label="${rotulo}">${ops.map(o => `<button type="button" data-a="${acao}" data-v="${o[0]}" aria-pressed="${o[0] === atual}">${o[1]}</button>`).join('')}</div>`;
  const pers = ks => ks.map(k => [k, PERIODOS[k]]);

  // ---------- cartões ----------
  const legenda = xs => `<p class="ev-leg">${xs.map(x => `<span><i class="ev-q ev-${x[0]}"></i>${x[1]}</span>`).join('')}</p>`;
  const verEx = id => `<div class="acoes"><button type="button" class="btn sm" data-x="explora" data-m="${esc(id)}">Ver exercícios</button></div>`;
  // O músculo aberto: o recorte dele, quanto cada parte recebeu e de onde vieram as séries. O mesmo embaixo do mapa e dentro da lista.
  function detalheMus(o, id) {
    const v = o.grupos.find(x => x.id === id), ps = v ? MC.DO_GRUPO[id] : [id], mx = maxDe(ps.map(p => o.partes[p] || 0)) || 1, cores = {}; ps.forEach(p => { const n = o.partes[p]; if (n) cores[p] = n > mx / 2 ? 'var(--accent)' : 'var(--mc-ajuda)'; });
    const nome = v ? v.nome : MC.PARTES[id].nome, n = o.partes[id] || 0, frase = v ? resumoDe(o, v) : n ? 'cerca de ' + pl(Math.round(n * 2) / 2, 'série', 'séries') + ' no período, sem mínimo nem máximo definidos' : 'sem treino direto no período';
    return `<div class="ev-dc">${MC.recorte(id, cores)}<div class="ev-dp"><p class="ev-sel"><b>${esc(nome)}</b>: ${esc(frase)}.</p>${v ? `<ul class="ev-ps" aria-label="Divisão entre as partes">${ps.map(p => { const k = o.partes[p] || 0; return `<li><span>${esc(MC.PARTES[p].nome)}</span><span class="num">${k ? q(Math.round(k * 2) / 2 || 0.5) : 'nada'}</span><i style="width:${(k / mx * 100).toFixed(0)}%"></i></li>`; }).join('')}</ul>` : ''}</div></div>
      ${v ? (v.exs.length ? `<p class="rot">De onde vieram</p><ul class="ev-de">${v.exs.map(x => `<li><span>${esc(x.nome)}</span><span class="num">${q(x.series)}</span></li>`).join('')}</ul>` : `<p class="nota">Nenhum exercício deste grupo no período.</p>`) : ''}${verEx(id)}`;
  }
  const verSeg = u => seg('ev-ver', [['series', 'Séries'], ['descanso', 'Descanso']], u.ver, 'O que o mapa mostra');
  function cartaoDescanso(h) {
    const u = est(), o = descanso(h), sel = o.grupos.find(x => x.id === u.mus) || (u.mus ? {id: u.mus, nome: MC.PARTES[u.mus] ? MC.PARTES[u.mus].nome : u.mus, dias: Infinity} : null);
    const nomeS = s => (s && ((N.por('tb_treino', s.treino_id) || {}).nome || s.nome)) || '', quando = x => x.data ? U.DIAS3[U.diaSemana(x.data)] + ', ' + dataTxt(x.data, comAno(x.data, h)) + (nomeS(x.sessao) ? ' · ' + nomeS(x.sessao) : '') : 'Nenhum exercício com ele de principal';
    const det = x => { const ps = MC.DO_GRUPO[x.id] || [], cores = {}; (ps.length ? ps : [x.id]).forEach(p => { const c = {p1: 'var(--accent)', p2: 'var(--mc-medio)', p3: 'var(--mc-leve)'}[pausaDe(o.dias(p))[0]]; if (c) cores[p] = c; });
      return `<div class="ev-dc">${MC.recorte(x.id, cores)}<div class="ev-dp"><p class="ev-sel"><b>${esc(x.nome)}</b>: ${haDias(x.dias)}.</p><ul class="ev-ps" aria-label="Partes">${ps.map(p => `<li><span>${esc(MC.PARTES[p].nome)}</span><span class="num">${haDias(o.dias(p))}</span></li>`).join('')}</ul></div></div>${verEx(x.id)}`; };
    const xs = o.grupos.slice().sort((a, b) => a.dias === b.dias ? 0 : b.dias - a.dias);
    return `<section class="card" data-ev="musculos"><div class="cab"><h2>Músculos treinados</h2></div>${verSeg(u)}
      ${mapaDescanso(o, u.mus)}${legenda(PAUSA)}<div class="ev-det" aria-live="polite">${sel && u.musDe === 'mapa' ? det(sel) : '<p class="ev-sel">Quanto mais forte a cor, mais recente o treino. Toque num músculo para ver as partes.</p>'}</div>
      <div class="ev-lista">${xs.map(x => { const on = u.mus === x.id && u.musDe === 'lista'; return `<div class="ev-mus"><button type="button" class="ev-l" data-a="ev-mus" data-v="${esc(x.id)}" aria-expanded="${on}"><span class="ev-t"><i class="ev-q ev-${pausaDe(x.dias)[0]}"></i><b>${esc(x.nome)}</b><span class="num">${haDias(x.dias)}</span></span><small>${esc(quando(x))}</small></button>${on ? `<div class="ev-ab">${det(x)}</div>` : ''}</div>`; }).join('')}</div>
      <p class="nota">Conta o último treino em que o músculo foi o principal do exercício. Os que estão parados há mais tempo vêm primeiro.</p></section>`;
  }
  function cartaoMusculos(h) {
    const u = est(); if (u.ver === 'descanso') return cartaoDescanso(h);
    const o = musculos(u.per, h), sem = u.per === 'sem', escala = maxDe(o.grupos.map(v => Math.max(v.max, v.media, sem ? v.planejado : 0))) || 1, pc = v => (v / escala * 100).toFixed(1), falta = faltou(o), extras = EXTRAS.some(p => o.partes[p]);
    const linha = v => { const on = v.id === u.mus && u.musDe === 'lista', lim = v.nivel === 'acima' ? 'Acima do máximo de ' + v.max : v.nivel === 'faixa' ? 'Na faixa de ' + v.min + ' a ' + v.max : v.nivel === 'abaixo' ? 'Abaixo do mínimo de ' + v.min : 'Sem treino';
      const det = [lim].concat(sem ? [v.planejado ? 'plano ' + q(v.planejado) : '', 'passada ' + q(v.antes)] : v.feito ? [pl(v.feito, 'série', 'séries'), num(v.pct, 0) + '% do total'] : []).filter(Boolean).join(' · ');
      return `<div class="ev-mus"><button type="button" class="ev-l" data-a="ev-mus" data-v="${esc(v.id)}" aria-expanded="${on}"><span class="ev-t"><i class="ev-q ev-${v.nivel}"></i><b>${esc(v.nome)}</b><span class="num">${sem ? pl(v.feito, 'série', 'séries') : q(v.media) + ' <small>por semana</small>'}</span></span>
        <span class="faixaV"><span class="zona" style="left:${pc(v.min)}%;width:${pc(v.max - v.min)}%"></span><i class="ev-${v.nivel}" style="width:${Math.min(100, pc(v.media))}%"></i></span><small>${det}</small></button>
        ${on ? `<div class="ev-ab">${detalheMus(o, v.id)}</div>` : ''}</div>`; };
    const quando = sem ? 'Semana de ' + U.fmtData(segundaDe(h)) : dataTxt(o.de || h, comAno(o.de || h, h)) + ' a ' + dataTxt(h, comAno(o.de || h, h));
    return `<section class="card" data-ev="musculos"><div class="cab"><h2>Músculos treinados</h2><span class="nota">${o.treinos || sem ? quando : ''}</span></div>${verSeg(u)}${seg('ev-per', pers(['sem', 'd30', 'm3', 'a1', 'tudo']), u.per, 'Período dos músculos')}
      ${mapa(o, u.mus)}${legenda(Object.keys(NIVEL).map(k => [k, NIVEL[k]]).concat(extras ? [['extra', 'Treinado, sem faixa']] : []))}
      <div class="ev-det" aria-live="polite">${u.mus && u.musDe === 'mapa' ? detalheMus(o, u.mus) : '<p class="ev-sel">Toque num músculo para ver as partes e de onde vieram as séries.</p>'}</div>
      ${falta.length ? `<div class="ev-falta"><p class="rot">${sem ? 'Falta nesta semana' : 'Sem treino no período'}</p><div class="ev-fs">${falta.map(x => `<button type="button" data-a="ev-falta" data-v="${esc(x.m)}">${esc(x.nome)}</button>`).join('')}</div></div>` : ''}
      <div class="ev-lista">${o.grupos.map(linha).join('')}</div>
      <p class="nota">Faixa cinza: mínimo e máximo de séries por semana. Série em músculo auxiliar conta meia, e série com drops conta uma.${sem ? '' : ' A cor vem da média por semana no período.'} A divisão entre as partes é aproximada, pelo tipo de exercício.</p>${maisFeitosHtml(h)}</section>`;
  }
  function maisFeitosHtml(h) {
    const u = est(), xs = maisFeitos(u.per, h), n = u.todosEx ? xs.length : 5; if (!xs.length) return '';
    return `<h3 class="ev-h3">Exercícios mais feitos</h3><ol class="ev-ex">${xs.slice(0, n).map(x => `<li><button type="button" class="ev-l" data-a="ev-ex" data-v="${esc(x.id)}" aria-label="${esc(x.nome)}: ${pl(x.treinos, 'treino', 'treinos')} e ${pl(x.series, 'série', 'séries')}. Ver gráfico"><span class="ev-t"><b>${esc(x.nome)}</b><span class="num">${pl(x.treinos, 'treino', 'treinos')} <small>· ${pl(x.series, 'série', 'séries')}</small></span></span></button></li>`).join('')}</ol>${xs.length > 5 ? `<div class="acoes"><button type="button" class="btn sm" data-a="ev-todos">${u.todosEx ? 'Ver só os 5 primeiros' : 'Ver todos os ' + xs.length}</button></div>` : ''}`;
  }
  function cartaoTreinos(h) {
    const u = est(), o = blocos(u.met, u.perT, h), M = METRICAS_TREINO[u.met], bs = o.blocos, n = bs.length, i = u.bloco != null && u.bloco < n ? u.bloco : n - 1, mx = Math.max(maxDe(bs.map(b => b.v)), o.meta || 0) || 1, passo = n > 12 ? Math.ceil(n / 5) : 1, topoI = bs.findIndex(b => b.v === mx);
    const cada = {semana: 'por semana', mes: 'por mês', ano: 'por ano'}[o.passo], nome = u.met === 'treinos' ? 'Treinos' : u.met === 'tempo' ? 'Tempo de treino' : M.nome;
    const todosRot = u.met === 'treinos' && n <= 13, rot = (b, k) => todosRot ? (b.v || '') : k === topoI && b.v ? M.txt(b.v) : '';
    return `<section class="card" data-ev="treinos"><div class="cab"><h2>${nome} ${cada}</h2>${o.meta ? `<span class="nota">meta: ${num(o.meta, 0)}</span>` : ''}</div>${seg('ev-met', Object.keys(METRICAS_TREINO).map(k => [k, METRICAS_TREINO[k].nome]), u.met, 'O que mostrar')}${seg('ev-pert', pers(['m3', 'a1', 'tudo']), u.perT, 'Período dos treinos')}
      <p class="ev-lido" aria-live="polite"><b>${M.txt(bs[i].v)}</b> <span>${esc(bs[i].nome)}${i === n - 1 ? ', em andamento' : ''}${o.media != null ? ' · média de ' + (M.media || M.txt)(o.media) + ' ' + cada : ''}</span></p>
      <div class="ev-cols${n > 13 ? ' muitas' : ''}">${o.meta ? `<u style="--h:${(o.meta / mx).toFixed(3)}"></u>` : ''}${bs.map((b, k) => `<button type="button" data-a="ev-bloco" data-v="${k}" aria-pressed="${k === i}" aria-label="${esc(b.nome)}: ${M.txt(b.v)}" title="${esc(b.nome)}: ${M.txt(b.v)}"><b${todosRot ? '' : n - k <= 2 ? ' class="fim"' : k < 2 ? ' class="ini"' : ''}>${rot(b, k)}</b><i style="--h:${(b.v / mx).toFixed(3)}"></i><span>${(n - 1 - k) % passo ? '' : b.rot}</span></button>`).join('')}</div></section>`;
  }
  const exercicios = () => N.linhas('tb_exercicio').map(e => ({id: e.exercicio_id, nome: e.nome, n: CL.sessoes(e.exercicio_id).length})).filter(e => e.n).sort((a, b) => b.n - a.n || (a.nome < b.nome ? -1 : 1));
  function cartaoExercicio(h) {
    const u = est(), xs = exercicios(), cab = '<h2>Progressão por exercício</h2>'; if (!xs.length) return `<section class="card" data-ev="exercicio">${cab}<p class="nota">Conclua os primeiros treinos para ver a progressão de cada exercício.</p></section>`;
    const ex = xs.find(x => x.id === u.ex) || xs[0], ms = metricasDe(ex.id), met = ms.includes(u.metEx) ? u.metEx : ms[0], M = METRICAS[met], tipo = CL.tipoDe(ex.id), ps = pontos(ex.id, met, u.perE, h), ano = ps.length > 0 && comAno(ps[0].data, ps[ps.length - 1].data);
    const lin = p => `<tr><td>${dataTxt(p.data, ano)}</td><td>${esc(serieTxt(p.serie, tipo))}${p.serie.rir != null ? ' (sobra ' + p.serie.rir + ')' : ''}${p.deload ? ' · leve' : ''}</td><td class="n">${esc(M.txt(p.v))}</td></tr>`;
    const tab = ls => `<div class="rolagem"><table class="tab"><thead><tr><th>Dia</th><th>Melhor série</th><th class="n">${M.curto}</th></tr></thead><tbody>${ls.map(lin).join('')}</tbody></table></div>`, inv = ps.slice().reverse(), b = ps.length ? melhorDe(ps, M) : null;
    const corpo = ps.length >= 2 ? grafico(ps, M, tipo, M.nome + ' em ' + ex.nome + ', de ' + dataTxt(ps[0].data, true) + ' a ' + dataTxt(ps[ps.length - 1].data, true) + '. Melhor: ' + M.txt(b.v)) + `<p class="nota">Melhor no período: <b>${esc(M.txt(b.v))}</b> em ${dataTxt(b.data, ano)}. ${M.nota}</p>`
      : `<p class="nota">${ex.n > ps.length ? 'Poucos treinos com este exercício no período. Escolha um período maior.' : 'Mais um treino com este exercício e a curva aparece.'}</p>`;
    return `<section class="card" data-ev="exercicio">${cab}<div class="linha ev-cx"><label class="campo" for="ev-ex"><span>Exercício</span><select id="ev-ex" data-ev-c="ex">${xs.map(x => `<option value="${esc(x.id)}"${x.id === ex.id ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label><label class="campo" for="ev-metrica"><span>Medida</span><select id="ev-metrica" data-ev-c="metEx">${ms.map(k => `<option value="${k}"${k === met ? ' selected' : ''}>${METRICAS[k].nome}</option>`).join('')}</select></label></div>
      ${seg('ev-pere', pers(['m3', 'a1', 'tudo']), u.perE, 'Período do gráfico')}${corpo}${ps.length ? tab(inv.slice(0, 6)) : ''}${ps.length > 6 ? `<details class="dica"><summary>Ver os outros ${ps.length - 6} treinos do período</summary>${tab(inv.slice(6))}</details>` : ''}</section>`;
  }
  function cartaoAderencia(h) {
    const ad = T.aderencia(h), barra = x => `<div class="barra ${x.pct >= 1 ? 'good' : ''}"><i style="width:${Math.max(0, Math.min(100, x.pct * 100)).toFixed(0)}%"></i></div>`;
    if (ad.nota == null) return '<section class="card"><div class="cab"><h2>Aderência</h2><span class="nota">últimos 7 dias</span></div><p class="nota">Você esteve em pausa nestes 7 dias: sem nota e sem cobrança.</p></section>';
    return `<section class="card"><div class="cab"><h2>Aderência</h2><span class="nota">últimos 7 dias</span></div><div class="val"><span class="big">${ad.nota}</span><span class="un">de 100</span></div>${ad.partes.map(x => `<div class="mus"><div class="cab"><span>${esc(x.nome)}</span><span class="num">${num(x.valor, 0)} de ${num(x.alvo, 0)} <span class="nota">· vale ${x.peso}</span></span></div>${barra(x)}</div>`).join('')}</section>`;
  }
  // Aviso que pede uma decisão fica à vista, embaixo da resposta. Os outros ficam na seção.
  const avisosHtml = al => `<p class="nota">Cada aviso sai de uma regra fixa sobre os seus registros. As regras estão na aba Plano.</p>${al.map(A().cartaoAlerta).join('')}`;
  // O envio (data-form="checkin") fica no app.js, junto com as outras gravações de dor e bem-estar.
  function cartaoCheckin(h) {
    const sg = segundaDe(h), ck = N.linhas('tb_checkin_semanal').find(c => c.data_inicio_semana === sg), dims = N.linhas('tb_dimensao_bem_estar').slice().sort(cmp('ordem'));
    const nota = dm => { const r = ck && N.por('tb_checkin_resposta', ck.checkin_semanal_id, dm); return r ? r.nota : 3; };
    return `<form class="card" data-form="checkin"><h2>Check-in da semana</h2><p class="nota">Semana de ${U.fmtData(sg)}. De 1 (ruim) a 5 (ótimo).</p><div class="linha">${dims.map(dm => `<label class="campo" for="ck-${dm.dimensao_bem_estar_id}"><span>${esc(dm.nome)}</span><select id="ck-${dm.dimensao_bem_estar_id}" data-dim="${dm.dimensao_bem_estar_id}">${[1, 2, 3, 4, 5].map(n => `<option value="${n}"${nota(dm.dimensao_bem_estar_id) === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}</div>
      ${T.regioes().map(r => { const x = N.linhas('tb_registro_dor').find(y => y.regiao_corporal_id === r.regiao_corporal_id && y.momento_dor_id === 'dia_a_dia' && y.data_registro === sg), v = x ? x.intensidade : 0; return `<label class="campo" for="ck-d-${esc(r.regiao_corporal_id)}"><span>${esc(r.nome)} no dia a dia: <output id="ck-d-${esc(r.regiao_corporal_id)}-o">${v}</output> de 10</span><input id="ck-d-${esc(r.regiao_corporal_id)}" data-reg="${esc(r.regiao_corporal_id)}" type="range" min="0" max="10" step="1" value="${v}"></label>`; }).join('')}
      <label class="campo" for="ck-nota"><span>Como foi a semana</span><textarea id="ck-nota" maxlength="600">${esc(ck && ck.observacao || '')}</textarea></label><button class="btn pri" type="submit">${ck ? 'Atualizar check-in' : 'Salvar check-in'}</button></form>`;
  }
  function cartaoRelatorio() {
    const rel = A().E.ui.rel;
    return `<section class="card"><h2>Relatório</h2><p class="nota">Resumo em texto dos últimos 14 dias, com os avisos do treinador.</p><div class="acoes"><button type="button" class="btn" data-a="copiar">Copiar relatório</button>${g.PWA.botaoCompartilhar('Compartilhar')}</div>${rel ? `<label class="campo" for="r-txt"><span>Selecione e copie</span><textarea id="r-txt" readonly rows="8">${esc(rel)}</textarea></label>` : ''}</section>`;
  }

  // ---------- a resposta: você está avançando? ----------
  // Quem julga é o veredito do Treinador, aqui contado nos 7 dias que terminam hoje: força, treinos e peso saem das mesmas contas dos avisos, das classes e do Corpo.
  function resposta(h) {
    h = h || hoje(); const v = T.veredito(addDias(h, -6)), p = T.peso(h), cs = CL.classes(h), maiusc = t => t.charAt(0).toUpperCase() + t.slice(1), pz = T.pausa(h), parou = T.diasDePausa(addDias(h, -6), h) > 0, kgSem = p && p.ritmoKg != null ? Math.round(p.ritmoKg * 10) / 10 || 0 : null;
    const numeros = [
      {id: 'treinos', valor: v ? v.feitos + (v.meta && !parou ? ' de ' + num(v.meta, 0) : '') : '0', rotulo: v && v.feitos === 1 && !v.meta ? 'treino em 7 dias' : 'treinos em 7 dias'},
      {id: 'classes', valor: v && v.exercicios ? v.subindo + ' de ' + v.exercicios : '–', rotulo: 'exercícios subindo'},
      {id: 'peso', valor: kgSem != null ? (kgSem > 0 ? '+' : kgSem < 0 ? '−' : '') + num(Math.abs(kgSem), 1) + ' kg' : p ? num(p.atual, 1) + ' kg' : '–', rotulo: kgSem != null ? 'peso por semana' : p ? 'peso médio' : 'sem pesagem'}];
    // Em pausa, ou nos dias logo depois dela sem treino, não há o que julgar nem cobrar.
    if (pz) return {tom: '', titulo: 'Em pausa', texto: 'A comparação espera você voltar, em ' + U.fmtData(pz.data_volta) + '.', numeros};
    if (parou && v && v.nivel === 'sem_treino') return {tom: '', titulo: 'De volta da pausa', texto: 'Depois dos próximos treinos, a resposta volta a aparecer aqui.', numeros};
    if (!v) return {tom: '', titulo: 'Ainda não dá para saber', texto: 'Com ' + CL.R.minTendencia + ' treinos do mesmo exercício, em 2 semanas ou mais, a resposta aparece aqui.', numeros};
    const f = v.forca, w = v.peso, parados = cs.filter(c => c.classe === 'parado').length, faltam = v.meta - v.feitos;
    const [tom, titulo] = v.nivel === 'sem_treino' ? ['warn', 'Nenhum treino em 7 dias'] : f > 0 ? (w < 0 ? ['warn', 'Na força, sim. No peso, não'] : ['good', 'Sim, você está avançando'])
      : f < 0 ? ['bad', w > 0 ? 'No peso, sim. Na força, não' : 'Não, a força está caindo'] : f === 0 ? (w > 0 ? ['good', 'No peso, sim. A força está estável'] : w < 0 ? ['warn', 'Ainda não'] : ['', 'Está estável por enquanto'])
      : w > 0 ? ['good', 'No peso, sim'] : w < 0 ? ['warn', 'No peso, ainda não'] : ['', 'Cedo para dizer'];
    const texto = [v.nivel === 'sem_treino' ? 'O próximo treino do plano é o passo para voltar a avançar.' : v.treinos < 0 && !parou ? (faltam === 1 ? 'Faltou 1 treino' : 'Faltaram ' + num(faltam, 0) + ' treinos') + ' para a meta da semana.' : '',
      f === 0 && v.subindo > v.caindo && v.subindo * 3 >= v.exercicios ? 'Há exercícios subindo, mas o conjunto ainda não passou das semanas anteriores.' : '', f < 0 ? 'Caiu em ' + v.caindo + ' de ' + v.exercicios + ' exercícios.' : '',
      parados ? (parados === 1 ? '1 exercício parou' : parados + ' exercícios pararam') + ' de subir.' : '', v.pesoTexto ? maiusc(v.pesoTexto) + '.' : '', v.falta.length ? 'Ainda não sei ' + v.falta.join(' nem ') + '.' : ''].filter(Boolean).join(' ');
    return {tom, titulo, texto, numeros};
  }
  function cartaoResposta(h) {
    const r = resposta(h), n = x => { const miolo = `<b>${esc(x.valor)}</b><span>${esc(x.rotulo)}</span>`; return x.id === 'peso' ? `<a href="#corpo">${miolo}</a>` : `<button type="button" data-a="ev-ir" data-v="${x.id}">${miolo}</button>`; };
    return `<section class="card ev-r ${r.tom}" data-ev="resposta"><p class="rot">Você está avançando?</p><h1>${esc(r.titulo)}</h1><p class="ev-rt">${esc(r.texto)}</p><div class="ev-tres">${r.numeros.map(n).join('')}</div>${g.HT.atalho()}</section>`;
  }

  // ---------- seções: uma linha com o resumo, que abre no toque ----------
  // Em tela larga sobra espaço: o mapa e o gráfico já vêm abertos.
  const larga = () => !!g.matchMedia && g.matchMedia('(min-width:1360px)').matches, aberta = id => { const v = est().sec[id]; return v != null ? v : larga() && (id === 'musculos' || id === 'exercicio'); };
  const secao = (id, titulo, resumo, corpo) => { const on = aberta(id); return `<div class="ev-sc" data-sec="${id}"><h2 class="ev-sh"><button type="button" class="ev-sb" data-a="ev-sec" data-v="${id}" aria-expanded="${on}">${window.PECAS.daSecao(id)}<span class="g"><b>${esc(titulo)}</b><small>${esc(resumo)}</small></span></button></h2>${on ? `<div class="ev-corpo">${corpo()}</div>` : ''}</div>`; };
  const lista2 = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1], grupo = xs => { const ok = xs.filter(Boolean); return ok.length ? `<section class="card ev-gr">${ok.join('')}</section>` : ''; };
  function resumoMusculos(h) {
    const o = musculos('sem', h), sem = o.grupos.filter(v => !v.feito).map(v => v.nome.toLowerCase()); if (!o.treinos) return 'Nenhum treino nesta semana';
    return !sem.length ? 'Todos os grupos treinados nesta semana' : sem.length > 3 ? (o.grupos.length - sem.length) + ' de ' + o.grupos.length + ' grupos treinados nesta semana' : 'Falta nesta semana: ' + lista2(sem);
  }
  function resumoTreinos(h) { const o = blocos('treinos', 'm3', h); return o.media != null ? 'Média de ' + METRICAS_TREINO.treinos.media(o.media) + ' por semana' : pl(o.blocos[o.blocos.length - 1].v, 'treino', 'treinos') + ' nesta semana'; }
  function resumoClasses(cs) { const n = (k, um, v) => { const x = cs.filter(c => c.classe === k).length; return x ? x + ' ' + (x === 1 ? um : v) : ''; }; return [n('caindo', 'caindo', 'caindo'), n('parado', 'parado', 'parados'), n('voltando', 'voltando', 'voltando'), n('avancando', 'avançando', 'avançando'), n('estavel', 'estável', 'estáveis')].filter(Boolean).join(' · ') || 'Poucos treinos para dizer'; }
  function tela() {
    const h = hoje(), al = T.alertas(h), decidir = al.filter(a => a.acao), outros = al.filter(a => !a.acao), cs = CL.classes(h), niv = CL.niveis(h).filter(n => n.resultado), ck = N.linhas('tb_checkin_semanal').some(c => c.data_inicio_semana === segundaDe(h));
    return `${A().faixa()}<div class="col grade"><div class="coluna">${cartaoResposta(h)}${decidir.map(A().cartaoAlerta).join('')}
      ${grupo([outros.length && secao('avisos', 'Avisos do treinador', outros[0].titulo + (outros.length > 1 ? ' e mais ' + (outros.length - 1) : ''), () => avisosHtml(outros))])}
      ${grupo([secao('musculos', 'Músculos treinados', resumoMusculos(h), () => cartaoMusculos(h)), secao('treinos', 'Treinos por semana', resumoTreinos(h), () => cartaoTreinos(h)), secao('aderencia', 'Aderência', (nota => nota == null ? 'Sem nota: 7 dias em pausa' : nota + ' de 100 nos últimos 7 dias')(T.aderencia(h).nota), () => cartaoAderencia(h))])}</div>
      <div class="coluna">${grupo([secao('exercicio', 'Progressão por exercício', 'Gráfico de força, carga e repetições', () => cartaoExercicio(h)), cs.length && secao('classes', 'Quem avança e quem parou', resumoClasses(cs), () => CL.cartaoClasses(h)),
        secao('niveis', 'Nível de força', niv.length ? niv.map(n => n.nome + ': ' + n.resultado.nome.toLowerCase()).join(' · ') : 'Agachamento, supino e terra', () => CL.cartaoNiveis(h)), exercicios().length && secao('recordes', 'Recordes', 'A melhor marca de cada exercício', () => CL.cartaoRecordes(h))])}
      ${grupo([secao('checkin', 'Check-in da semana', ck ? 'Feito nesta semana' : 'Falta o desta semana', () => cartaoCheckin(h)), secao('relatorio', 'Relatório', 'Texto dos últimos 14 dias, para copiar', cartaoRelatorio)])}</div></div>`;
  }

  // ---------- ações ----------
  // Redesenhar não apaga o check-in que a pessoa começou a preencher, nem quando ela fecha a seção e volta.
  function pinta() {
    const u = est(), campos = () => { const f = $('[data-form="checkin"]'); return f ? Array.from(f.elements).filter(e => e.id) : []; }, xs = campos(), sem = segundaDe(hoje()); if (xs.length) u.ck = {sem, v: xs.map(e => [e.id, e.value])};
    A().render(true); if (u.ck && u.ck.sem === sem) campos().forEach(e => { const v = u.ck.v.find(x => x[0] === e.id), o = $('#' + e.id + '-o'); if (v) { e.value = v[1]; if (o) o.textContent = v[1]; } });
  }
  function desenha(b) {
    pinta(); if (!b) return true;
    const n = $(`#app [data-a="${b.dataset.a}"]${b.dataset.v ? `[data-v="${b.dataset.v}"]` : ''}`); if (n) n.focus({preventScroll: true});   // quem usa teclado continua onde estava
    return true;
  }
  const mostraSecao = id => { const c = $(`[data-sec="${id}"]`); if (c) c.scrollIntoView({block: 'start'}); }, mostraGrafico = () => mostraSecao('exercicio');
  function acao(nome, b) {
    const u = est(), v = b.dataset.v;
    switch (nome) {
      case 'ev-sec': u.sec[v] = !aberta(v); return desenha(b);
      case 'ev-ir': u.sec[v] = true; desenha(); mostraSecao(v); { const t = $(`[data-a="ev-sec"][data-v="${v}"]`); if (t) t.focus({preventScroll: true}); } return true;
      case 'ev-per': u.per = v; u.todosEx = false; return desenha(b);
      case 'ev-mus': escolheMusculo(v, 'lista'); return desenha(b);
      case 'ev-falta': u.mus = v; u.musDe = 'mapa'; desenha(b); { const p = $('.ev-det'); if (p) p.scrollIntoView({block: 'nearest'}); } return true;
      case 'ev-ver': u.ver = v; u.mus = u.musDe = null; return desenha(b);
      case 'ev-todos': u.todosEx = !u.todosEx; return desenha(b);
      case 'ev-met': u.met = v; return desenha(b);
      case 'ev-pert': u.perT = v; u.bloco = null; return desenha(b);
      case 'ev-bloco': u.bloco = +v; return desenha(b);
      case 'ev-pere': u.perE = v; return desenha(b);
      case 'ev-ex': u.ex = v; u.sec.exercicio = true; if (['a1', 'tudo'].includes(u.per)) u.perE = u.per; desenha(); mostraGrafico(); return true;
    }
    return false;
  }
  function campo(ev) { if (ev.type !== 'change') return true; est()[ev.target.dataset.evC] = ev.target.value; pinta(); return true; }
  // Abre a Evolução já no gráfico do exercício, de qualquer tela.
  function abreSecao(id) { est().sec[id] = true; location.hash = 'evolucao'; setTimeout(() => mostraSecao(id), 60); }
  function abre(exId) { est().ex = exId; est().sec.exercicio = true; location.hash = 'evolucao'; setTimeout(mostraGrafico, 60); }

  g.EV = {tela, acao, campo, abre, abreSecao, resposta, grafico, inicio, musculos, maisFeitos, blocos, metricasDe, pontos, METRICAS, NIVEL, descanso, faltou};
})(typeof window !== 'undefined' ? window : globalThis);
